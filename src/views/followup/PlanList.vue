<script setup>
import { computed, onMounted, ref } from 'vue'
import { dictOptions, loadDicts } from '@/utils/dict'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  adjustPlanApi,
  planSuggestionApi,
  detectLostApi,
  generatePlansApi,
  listLostApi,
  listPlansApi,
  listSpecsApi,
  planChangesApi,
  recoverLostApi,
  updateSpecApi
} from '@/api/followup'

const loading = ref(false)
const generating = ref(false)
const rows = ref([])
const total = ref(0)
const year = new Date().getFullYear()

const query = ref({
  page: 1,
  size: 10,
  keyword: '',
  planYear: String(year),
  status: ''
})

const statusOptions = ['执行中', '已终止', '已完成']
const riskClass = (level) => ({
  低危: 'tag-low', 中危: 'tag-mid', 高危: 'tag-high', 极高危: 'tag-critical'
}[level] || 'tag-plain')

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / query.value.size)))
const pageNumbers = computed(() => {
  const pages = []
  const start = Math.max(1, query.value.page - 2)
  const end = Math.min(totalPages.value, start + 4)
  for (let p = start; p <= end; p += 1) pages.push(p)
  return pages
})

// ---------- 规范配置 ----------
const specVisible = ref(false)
const specs = ref([])
const specLoading = ref(false)
const editVisible = ref(false)
const editing = ref(false)
const editForm = ref({ id: null, diseaseName: '', riskLevel: '', freqDays: 60, way: '电话随访', items: '', enabled: 1 })
const FALLBACK_WAYS = ['门诊随访', '电话随访', '上门随访', '集中随访']
const wayOptions = ref([...FALLBACK_WAYS])
loadDicts().then(() => {
  const opts = dictOptions('followup_way').map((o) => o.value)
  if (opts.length) wayOptions.value = opts
})

async function load() {
  loading.value = true
  try {
    const data = await listPlansApi({
      page: query.value.page,
      size: query.value.size,
      keyword: query.value.keyword || undefined,
      planYear: query.value.planYear || undefined,
      status: query.value.status || undefined
    })
    rows.value = data.list || []
    total.value = data.total || 0
  } catch (e) {
    rows.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function search() {
  query.value.page = 1
  load()
}

function reset() {
  query.value = { page: 1, size: 10, keyword: '', planYear: String(year), status: '' }
  load()
}

function goPage(p) {
  if (p < 1 || p > totalPages.value) return
  query.value.page = p
  load()
}

async function generate() {
  try {
    await ElMessageBox.confirm(
      `将按患者分层与病种规范生成 ${query.value.planYear} 年度随访计划；已存在的计划会更新下次随访日期（不会重复创建）。`,
      '生成年度随访计划',
      { type: 'warning', confirmButtonText: '开始生成', cancelButtonText: '取消' }
    )
  } catch (e) {
    return
  }
  generating.value = true
  try {
    const res = await generatePlansApi({ year: Number(query.value.planYear) })
    ElMessage.success(res.message || '生成完成')
    query.value.page = 1
    await load()
  } catch (e) {
    // 拦截器已提示
  } finally {
    generating.value = false
  }
}

async function openSpecs() {
  specVisible.value = true
  specLoading.value = true
  try {
    specs.value = (await listSpecsApi({})) || []
  } catch (e) {
    specs.value = []
  } finally {
    specLoading.value = false
  }
}

function openEdit(spec) {
  editForm.value = {
    id: spec.id,
    diseaseName: spec.diseaseName,
    riskLevel: spec.riskLevel,
    freqDays: spec.freqDays,
    way: spec.way,
    items: spec.items || '',
    enabled: spec.enabled
  }
  editVisible.value = true
}

async function submitEdit() {
  editing.value = true
  try {
    await updateSpecApi(editForm.value.id, {
      freqDays: editForm.value.freqDays,
      way: editForm.value.way,
      items: editForm.value.items || null,
      enabled: editForm.value.enabled
    })
    ElMessage.success('规范已保存，重新生成计划后生效')
    editVisible.value = false
    specs.value = (await listSpecsApi({})) || []
  } catch (e) {
    // 拦截器已提示
  } finally {
    editing.value = false
  }
}

// ---------- 失访识别（F3-05） ----------
const lostVisible = ref(false)
const lostRows = ref([])
const lostLoading = ref(false)
const detecting = ref(false)
const detectDays = ref(14)

async function openLost() {
  lostVisible.value = true
  await loadLost()
}

async function loadLost() {
  lostLoading.value = true
  try {
    lostRows.value = (await listLostApi()) || []
  } catch (e) {
    lostRows.value = []
  } finally {
    lostLoading.value = false
  }
}

async function runDetect() {
  detecting.value = true
  try {
    const res = await detectLostApi({ days: detectDays.value })
    ElMessage.success(res.message || '识别完成')
    await loadLost()
    await load()
  } catch (e) {
    // 拦截器已提示
  } finally {
    detecting.value = false
  }
}

async function recover(row) {
  try {
    await ElMessageBox.confirm(
      `确认恢复「${row.patientName}」的随访？患者将回到「在管」，相关计划恢复执行中。`,
      '恢复随访',
      { type: 'warning', confirmButtonText: '恢复', cancelButtonText: '取消' }
    )
  } catch (e) {
    return
  }
  try {
    await recoverLostApi(row.patientId)
    ElMessage.success('已恢复随访')
    await loadLost()
    await load()
  } catch (e) {
    // 拦截器已提示
  }
}

// ---------- 计划调整（F3-04） ----------
const adjustVisible = ref(false)
const adjustSaving = ref(false)
const adjustForm = ref({ planId: null, patientName: '', diseaseName: '', nextDate: '', freqDays: 60, way: '电话随访', reason: '' })
const adjustChanges = ref([])
const adjustRules = {
  reason: [{ required: true, message: '请填写调整原因', trigger: 'blur' }]
}
const adjustFormRef = ref()

async function openAdjust(row) {
  adjustForm.value = {
    planId: row.id,
    patientName: row.patientName,
    diseaseName: row.diseaseName,
    nextDate: row.nextDate,
    freqDays: Number(String(row.freqText || '').replace(/\D/g, '')) || 60,
    way: row.way || '电话随访',
    reason: ''
  }
  adjustChanges.value = []
  adjustVisible.value = true
  adjustFormRef.value?.clearValidate?.()
  try {
    adjustChanges.value = (await planChangesApi(row.id)) || []
  } catch (e) {
    adjustChanges.value = []
  }
}

async function submitAdjust() {
  if (!adjustFormRef.value) return
  await adjustFormRef.value.validate(async (valid) => {
    if (!valid) return
    adjustSaving.value = true
    try {
      await adjustPlanApi(adjustForm.value.planId, {
        nextDate: adjustForm.value.nextDate || null,
        freqDays: adjustForm.value.freqDays,
        way: adjustForm.value.way,
        reason: adjustForm.value.reason.trim()
      })
      ElMessage.success('计划已调整，变更已留痕')
      adjustVisible.value = false
      await load()
    } catch (e) {
      // 拦截器统一提示（如“没有需要调整的内容”）
    } finally {
      adjustSaving.value = false
    }
  })
}

// ---------- 计划建议（F3-03） ----------
const suggestVisible = ref(false)
const suggestLoading = ref(false)
const applying = ref(false)
const suggestion = ref(null)
const suggestRow = ref(null)

async function openSuggest(row) {
  suggestRow.value = row
  suggestion.value = null
  suggestVisible.value = true
  suggestLoading.value = true
  try {
    suggestion.value = await planSuggestionApi({ patientId: row.patientId, diseaseId: row.diseaseId })
  } catch (e) {
    suggestion.value = null
  } finally {
    suggestLoading.value = false
  }
}

async function applySuggestion() {
  if (!suggestion.value || !suggestRow.value) return
  applying.value = true
  try {
    await adjustPlanApi(suggestRow.value.id, {
      nextDate: suggestion.value.suggestedDate,
      freqDays: suggestion.value.suggestedFreqDays,
      way: suggestion.value.suggestedWay,
      reason: '采纳系统建议（F3-03 规则版）：' + suggestion.value.summary
    })
    ElMessage.success('已采纳建议并调整计划')
    suggestVisible.value = false
    await load()
  } catch (e) {
    // 拦截器已提示
  } finally {
    applying.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="page-head">
    <div>
      <div class="crumb">首页 / 随访计划</div>
      <h1>随访计划</h1>
      <div class="sub">按病种与分层的年度计划；计划由规范自动生成，调整需留痕。</div>
    </div>
    <div class="spacer" />
    <button class="btn" @click="openSpecs">随访规范配置</button>
    <button class="btn" @click="openLost">失访名单</button>
    <button class="btn btn-primary" :loading="generating" @click="generate">生成年度计划</button>
  </div>

  <div class="card">
    <div class="filter">
      <div class="f">
        <label>患者 / 档案号</label>
        <input v-model="query.keyword" class="input" placeholder="支持模糊搜索" @keyup.enter="search" />
      </div>
      <div class="f">
        <label>计划年度</label>
        <select v-model="query.planYear" class="select">
          <option :value="String(year)">{{ year }}</option>
          <option :value="String(year - 1)">{{ year - 1 }}</option>
        </select>
      </div>
      <div class="f">
        <label>状态</label>
        <select v-model="query.status" class="select">
          <option value="">全部</option>
          <option v-for="s in statusOptions" :key="s" :value="s">{{ s }}</option>
        </select>
      </div>
      <div class="spacer" />
      <button class="btn" @click="reset">重置</button>
      <button class="btn btn-primary" @click="search">查询</button>
    </div>

    <div class="table-wrap">
      <table class="table">
        <thead>
          <tr>
            <th>患者</th>
            <th>病种</th>
            <th>分层</th>
            <th>频次</th>
            <th>随访方式</th>
            <th>下次随访</th>
            <th>责任医生</th>
            <th>状态</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td colspan="9" style="text-align: center; padding: 32px; color: var(--c-text-3)">加载中…</td>
          </tr>
          <tr v-else-if="rows.length === 0">
            <td colspan="9">
              <div class="empty">
                <div class="box">◌</div>
                <div>还没有随访计划</div>
                <div class="hint">点右上角「生成年度计划」，系统会按规范为在管患者批量生成</div>
              </div>
            </td>
          </tr>
          <tr v-for="row in rows" v-else :key="row.id" :class="{ 'danger-row': row.overdue }">
            <td><b>{{ row.patientName }}</b> <span class="muted">{{ row.patientNo }}</span></td>
            <td>{{ row.diseaseName || '—' }}</td>
            <td><span class="tag" :class="riskClass(row.riskLevel)"><span class="dot" />{{ row.riskLevel }}</span></td>
            <td>{{ row.freqText || '—' }}</td>
            <td>{{ row.way || '—' }}</td>
            <td class="num">
              {{ row.nextDate || '—' }}
              <span v-if="row.overdue" class="tag tag-high" style="margin-left: 6px"><span class="dot" />逾期</span>
            </td>
            <td>{{ row.doctorName || '—' }}</td>
            <td>{{ row.status }}</td>
            <td class="actions">
              <a href="javascript:void(0)" @click="openSuggest(row)">建议</a>
              <a href="javascript:void(0)" @click="openAdjust(row)">调整</a>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="pager">
      <span>共 {{ total }} 条</span>
      <div class="spacer" />
      <button :disabled="query.page === 1" @click="goPage(query.page - 1)">‹</button>
      <button v-for="p in pageNumbers" :key="p" :class="{ active: p === query.page }" @click="goPage(p)">{{ p }}</button>
      <button :disabled="query.page >= totalPages" @click="goPage(query.page + 1)">›</button>
    </div>
  </div>

  <!-- 规范配置抽屉 -->
  <el-drawer v-model="specVisible" title="随访规范配置（F3-01）" size="720px">
    <div class="callout" style="margin-bottom: 12px">
      <span class="badge">说明</span>
      规范按「病种 + 分层」定义随访间隔与方式；修改后需重新生成计划才会生效。
    </div>
    <div v-if="specLoading" class="hint">加载中…</div>
    <table v-else class="table">
      <thead>
        <tr>
          <th>病种</th>
          <th>分层</th>
          <th>间隔</th>
          <th>频次</th>
          <th>方式</th>
          <th>必查项目</th>
          <th>状态</th>
          <th>操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="s in specs" :key="s.id">
          <td>{{ s.diseaseName }}</td>
          <td><span class="tag" :class="riskClass(s.riskLevel)"><span class="dot" />{{ s.riskLevel }}</span></td>
          <td class="num">{{ s.freqDays }} 天</td>
          <td>{{ s.freqText }}</td>
          <td>{{ s.way }}</td>
          <td class="muted">{{ s.items || '—' }}</td>
          <td>
            <span class="tag" :class="s.enabled === 1 ? 'tag-low' : 'tag-plain'">
              <span class="dot" />{{ s.enabled === 1 ? '启用' : '停用' }}
            </span>
          </td>
          <td class="actions"><a href="javascript:void(0)" @click="openEdit(s)">编辑</a></td>
        </tr>
      </tbody>
    </table>
  </el-drawer>

  <!-- 编辑规范 -->
  <el-dialog v-model="editVisible" :title="`编辑规范 · ${editForm.diseaseName} / ${editForm.riskLevel}`" width="480px">
    <el-form label-width="96px">
      <el-form-item label="随访间隔">
        <el-input-number v-model="editForm.freqDays" :min="7" :max="365" :step="15" />
        <span class="hint" style="margin-left: 8px">天</span>
      </el-form-item>
      <el-form-item label="随访方式">
        <el-select v-model="editForm.way" style="width: 100%">
          <el-option v-for="w in wayOptions" :key="w" :label="w" :value="w" />
        </el-select>
      </el-form-item>
      <el-form-item label="必查项目">
        <el-input v-model="editForm.items" type="textarea" :rows="2" maxlength="200" show-word-limit placeholder="顿号分隔，如：血压、用药、症状" />
      </el-form-item>
      <el-form-item label="启用">
        <el-switch v-model="editForm.enabled" :active-value="1" :inactive-value="0" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="editVisible = false">取消</el-button>
      <el-button type="primary" :loading="editing" @click="submitEdit">保存</el-button>
</template>
  </el-dialog>
    <!-- 失访名单抽屉 -->
<el-drawer v-model="lostVisible" title="失访名单（F3-05）" size="760px">
  <div class="lost-head">
    <span class="hint">扫描「计划日期已超期且无有效随访」的患者；超期阈值：</span>
    <el-select v-model="detectDays" style="width: 110px" size="small">
      <el-option :value="7" label="7 天" />
      <el-option :value="14" label="14 天（默认）" />
      <el-option :value="30" label="30 天" />
    </el-select>
    <button class="btn btn-sm btn-primary" :disabled="detecting" @click="runDetect">
      {{ detecting ? '识别中…' : '执行识别' }}
    </button>
    <span class="hint" style="margin-left: auto">共 {{ lostRows.length }} 位失访患者</span>
  </div>

  <div v-if="lostLoading" class="hint">加载中…</div>
  <div v-else-if="lostRows.length === 0" class="empty-block">
    暂无失访患者。点「执行识别」，系统会按阈值扫描超期未随访的计划并标记。
  </div>
  <table v-else class="table">
    <thead>
      <tr>
        <th>患者</th>
        <th>病种</th>
        <th>计划日期</th>
        <th>超期</th>
        <th>责任医生</th>
        <th>团队</th>
        <th>操作</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="row in lostRows" :key="row.planId" class="danger-row">
        <td><b>{{ row.patientName }}</b> <span class="muted">{{ row.patientNo }}</span></td>
        <td>{{ row.diseaseName || '—' }}</td>
        <td class="num">{{ row.planDate || '—' }}</td>
        <td><span class="tag tag-high"><span class="dot" />{{ row.overdueDays }} 天</span></td>
        <td>{{ row.doctorName || '—' }}</td>
        <td>{{ row.teamName || '—' }}</td>
        <td class="actions">
          <a href="javascript:void(0)" @click="recover(row)">恢复随访</a>
        </td>
      </tr>
    </tbody>
  </table>
</el-drawer>

  <!-- 调整计划（F3-04） -->
  <el-dialog v-model="adjustVisible" :title="`调整随访计划 · ${adjustForm.patientName} / ${adjustForm.diseaseName || ''}`" width="520px" :close-on-click-modal="false">
    <el-form ref="adjustFormRef" :model="adjustForm" :rules="adjustRules" label-width="96px">
      <el-form-item label="下次随访">
        <el-date-picker v-model="adjustForm.nextDate" type="date" value-format="YYYY-MM-DD" placeholder="选择日期" style="width: 100%" />
      </el-form-item>
      <el-form-item label="随访间隔">
        <el-input-number v-model="adjustForm.freqDays" :min="7" :max="365" :step="15" />
        <span class="hint" style="margin-left: 8px">天</span>
      </el-form-item>
      <el-form-item label="随访方式">
        <el-select v-model="adjustForm.way" style="width: 100%">
          <el-option v-for="w in wayOptions" :key="w" :label="w" :value="w" />
        </el-select>
      </el-form-item>
      <el-form-item label="调整原因" prop="reason">
        <el-input v-model="adjustForm.reason" type="textarea" :rows="2" maxlength="200" show-word-limit placeholder="必填，如：患者血压波动，提前面访" />
      </el-form-item>
    </el-form>

    <div v-if="adjustChanges.length" class="change-box">
      <div class="change-title">调整记录（最近 {{ adjustChanges.length }} 条）</div>
      <div v-for="c in adjustChanges.slice(0, 3)" :key="c.id" class="change-row">
        <span class="muted">{{ c.createdAt }}</span>
        {{ c.fromFreq }} → {{ c.toFreq }}；{{ c.fromWay }} → {{ c.toWay }}；{{ c.fromDate }} → {{ c.toDate }}
        <div class="hint">原因：{{ c.reason }}（{{ c.operator }}）</div>
      </div>
    </div>

    <template #footer>
      <el-button @click="adjustVisible = false">取消</el-button>
      <el-button type="primary" :loading="adjustSaving" @click="submitAdjust">保存调整</el-button>
    </template>
  </el-dialog>

  <!-- 计划建议（F3-03） -->
  <el-dialog v-model="suggestVisible" :title="`随访计划建议 · ${suggestRow?.patientName || ''} / ${suggestRow?.diseaseName || ''}`" width="620px">
    <div v-if="suggestLoading" class="hint">分析中…</div>
    <div v-else-if="!suggestion" class="hint">暂时无法生成建议</div>
    <div v-else>
      <div class="suggest-head">
        <span class="tag" :class="suggestion.priority === '高' ? 'tag-high' : (suggestion.priority === '中' ? 'tag-mid' : 'tag-low')">
          <span class="dot" />优先级 {{ suggestion.priority }}
        </span>
        <span class="hint">基线 {{ suggestion.baseFreqDays }} 天 → 建议 {{ suggestion.suggestedFreqDays }} 天 · {{ suggestion.suggestedWay }} · {{ suggestion.suggestedDate }}</span>
      </div>
      <div class="suggest-summary">{{ suggestion.summary }}</div>

      <table class="table" style="margin-top: 10px">
        <thead>
          <tr><th>依据</th><th>影响</th><th>间隔</th><th>说明</th></tr>
        </thead>
        <tbody>
          <tr v-for="f in suggestion.factors" :key="f.name">
            <td>{{ f.name }}</td>
            <td>
              <span class="tag" :class="f.impact === '收紧' ? 'tag-high' : 'tag-plain'">
                <span class="dot" />{{ f.impact }}
              </span>
            </td>
            <td class="num">{{ f.freqAfter }} 天</td>
            <td class="hint">{{ f.detail }}</td>
          </tr>
        </tbody>
      </table>
      <div class="hint" style="margin-top: 8px">
        规则版建议（{{ suggestion.ruleVersion }}），仅供参考；采纳后按 F3-04 调整并留痕，AI 大模型接入后自动升级为智能建议。
      </div>
    </div>
    <template #footer>
      <el-button @click="suggestVisible = false">关闭</el-button>
      <el-button type="primary" :loading="applying" :disabled="!suggestion" @click="applySuggestion">采纳建议</el-button>
    </template>
  </el-dialog>

</template>

<style scoped>
.suggest-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}
.suggest-summary {
  background: var(--c-primary-50);
  border-radius: var(--r-sm);
  padding: 8px 10px;
  font-size: 12.5px;
  color: var(--c-text-1);
}

.change-box {
  border-top: 1px dashed var(--c-border);
  margin-top: 4px;
  padding-top: 10px;
}
.change-title {
  font-size: 12.5px;
  color: var(--c-text-2);
  margin-bottom: 6px;
}
.change-row {
  font-size: 12px;
  color: var(--c-text-2);
  line-height: 1.7;
  margin-bottom: 6px;
}

.lost-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.empty-block {
  border: 1px dashed var(--c-border);
  border-radius: var(--r-md);
  padding: 20px;
  text-align: center;
  color: var(--c-text-3);
  font-size: 12.5px;
  line-height: 1.7;
  background: var(--c-bg);
}
</style>
