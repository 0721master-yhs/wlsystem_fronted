<script setup>
import { onMounted, reactive, ref, watch } from 'vue'
import { dictOptions, loadDicts } from '@/utils/dict'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { createMedication, pageMedications, patientOptions, updateMedication } from '@/api/medication'
import { calcAdherence, createAdherence, pageAdherences, analyzeAdherence } from '@/api/medicationAdherence'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const userStore = useUserStore()

/** 护士无 medication:edit 权限（TC-F5-06）：编辑登记/提醒启停提示转家庭医生 */
function requireEditPerm() {
  if (!userStore.hasPerm('medication:edit')) {
    ElMessage.warning('当前角色无停药/换药权限，涉及用药调整请转家庭医生处理')
    return false
  }
  return true
}

/* ---------------- 列表查询 ---------------- */
const loading = ref(false)
const total = ref(0)
const list = ref([])
const query = reactive({ keyword: '', adherence: '', page: 1, size: 10 })

const FALLBACK_ADHERENCE = ['规律', '间断', '不服药']
const adherenceOptions = ref([...FALLBACK_ADHERENCE])
loadDicts().then(() => {
  const opts = dictOptions('adherence').map((o) => o.value)
  if (opts.length) adherenceOptions.value = opts
})
const adherenceTags = {
  规律: 'tag-low',
  间断: 'tag-mid',
  不服药: 'tag-high'
}

async function load() {
  loading.value = true
  try {
    const data = await pageMedications({
      keyword: query.keyword || undefined,
      adherence: query.adherence || undefined,
      page: query.page,
      size: query.size
    })
    list.value = data.list || []
    total.value = data.total || 0
  } finally {
    loading.value = false
  }
}

function search() {
  query.page = 1
  load()
}

function totalPage() {
  return Math.max(1, Math.ceil(total.value / query.size))
}

function goPage(p) {
  if (p < 1 || p > totalPage()) return
  query.page = p
  load()
}

/* ---------------- 登记用药 ---------------- */
const dialogVisible = ref(false)
const saving = ref(false)
const editingId = ref(null)
const form = reactive({
  patientId: null,
  drugName: '',
  dosage: '',
  freq: '',
  startDate: '',
  endDate: '',
  adherenceLevel: ''
})

const patientOpts = ref([])
const patientLoading = ref(false)

async function searchPatients(kw) {
  patientLoading.value = true
  try {
    patientOpts.value = (await patientOptions(kw || '')) || []
  } finally {
    patientLoading.value = false
  }
}

function openCreate() {
  editingId.value = null
  Object.assign(form, { patientId: null, drugName: '', dosage: '', freq: '', startDate: '', endDate: '', adherenceLevel: '' })
  patientOpts.value = []
  dialogVisible.value = true
}

function openEdit(row) {
  if (!requireEditPerm()) return
  editingId.value = row.id
  Object.assign(form, {
    patientId: row.patientId,
    drugName: row.drugName,
    dosage: row.dosage,
    freq: row.freq,
    startDate: row.startDate,
    endDate: row.endDate || '',
    adherenceLevel: row.adherenceLevel || ''
  })
  patientOpts.value = [
    { id: row.patientId, patientNo: row.patientNo, name: row.patientName, riskLevel: row.riskLevel }
  ]
  dialogVisible.value = true
}

async function save() {
  if (!editingId.value && !form.patientId) {
    ElMessage.warning('请选择患者')
    return
  }
  if (!form.drugName || !form.dosage || !form.freq || !form.startDate) {
    ElMessage.warning('请填写药品、剂量、频次与开始日期')
    return
  }
  if (form.endDate && form.endDate < form.startDate) {
    ElMessage.warning('结束日期不能早于开始日期')
    return
  }
  saving.value = true
  try {
    const payload = {
      drugName: form.drugName,
      dosage: form.dosage,
      freq: form.freq,
      startDate: form.startDate,
      endDate: form.endDate || null,
      adherenceLevel: form.adherenceLevel || null
    }
    if (editingId.value) {
      await updateMedication(editingId.value, payload)
      ElMessage.success('已更新用药登记')
    } else {
      await createMedication({ ...payload, patientId: form.patientId })
      ElMessage.success('用药登记成功')
    }
    dialogVisible.value = false
    load()
  } finally {
    saving.value = false
  }
}

function goReminder(row) {
  router.push({ path: '/medication-reminder', query: { patientId: row.patientId } })
}

/* ---------------- 依从性记录（F5-03） ---------------- */
const levelTags = { 规律: 'tag-low', 间断: 'tag-mid', 不服药: 'tag-high' }

const adhVisible = ref(false)
const adhSaving = ref(false)
const adhCalcLoading = ref(false)
const adhForm = reactive({ medicationId: null, missedCount: 0, stopFlag: false, missedDetail: '' })
const adhTarget = ref(null)
const adhCalc = ref(null)
const adhHistory = ref([])
const adhAnalysis = ref(null)
const adhAnalysisLoading = ref(false)

function openAdherence(row) {
  adhTarget.value = row
  Object.assign(adhForm, { medicationId: row.id, missedCount: 0, stopFlag: false, missedDetail: '' })
  adhHistory.value = []
  adhAnalysis.value = null
  adhVisible.value = true
  loadCalc()
  loadAdhHistory()
  loadAnalysis(row.patientId)
}

async function loadAnalysis(patientId) {
  adhAnalysisLoading.value = true
  try {
    adhAnalysis.value = await analyzeAdherence(patientId)
  } finally {
    adhAnalysisLoading.value = false
  }
}

async function loadCalc() {
  adhCalcLoading.value = true
  try {
    adhCalc.value = await calcAdherence({
      medicationId: adhForm.medicationId,
      missedCount: adhForm.missedCount,
      stopFlag: adhForm.stopFlag
    })
  } finally {
    adhCalcLoading.value = false
  }
}

watch(adhForm, () => {
  if (adhVisible.value) loadCalc()
})

async function loadAdhHistory() {
  const data = await pageAdherences({ medicationId: adhForm.medicationId, size: 10 })
  adhHistory.value = data.list || []
}

async function saveAdherence() {
  if (adhForm.missedCount === null || adhForm.missedCount < 0) {
    ElMessage.warning('请填写漏服次数')
    return
  }
  adhSaving.value = true
  try {
    await createAdherence({
      medicationId: adhForm.medicationId,
      missedCount: adhForm.missedCount,
      stopFlag: adhForm.stopFlag,
      missedDetail: adhForm.missedDetail || null
    })
    ElMessage.success('已记录依从性并回写用药登记等级')
    adhVisible.value = false
    load()
    loadAdhHistory()
  } finally {
    adhSaving.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="page-head">
    <div>
      <div class="crumb">首页 / 用药管理</div>
      <h1>用药管理</h1>
      <div class="sub">用药方案登记与提醒设置；依从性分析由后续功能接入，换药停药一律转医生处理。</div>
    </div>
    <div class="spacer" />
  </div>

  <div class="card">
    <div class="filter">
      <div class="f">
        <label>患者</label>
        <input v-model="query.keyword" class="input" placeholder="姓名 / 档案号" @keyup.enter="search" />
      </div>
      <div class="f">
        <label>依从性</label>
        <select v-model="query.adherence" class="select">
          <option value="">全部</option>
          <option v-for="a in adherenceOptions" :key="a">{{ a }}</option>
        </select>
      </div>
      <div class="spacer" />
      <button class="btn" :disabled="loading" @click="search">查询</button>
      <button class="btn btn-primary" @click="openCreate">＋ 登记用药</button>
    </div>

    <div class="table-wrap">
      <table class="table">
        <thead>
          <tr>
            <th>患者</th><th>药品</th><th>剂量</th><th>频次</th>
            <th>开始日期</th><th>结束日期</th><th>依从性</th><th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in list" :key="row.id">
            <td><b>{{ row.patientName }}</b></td>
            <td>{{ row.drugName }}</td>
            <td>{{ row.dosage }}</td>
            <td>{{ row.freq }}</td>
            <td class="num">{{ row.startDate }}</td>
            <td class="num">{{ row.endDate || '—' }}</td>
            <td>
              <span v-if="row.adherenceLevel" :class="['tag', adherenceTags[row.adherenceLevel] || 'tag-plain']">
                <span class="dot" />{{ row.adherenceLevel }}
              </span>
              <span v-else class="tag tag-plain"><span class="dot" />未评估</span>
            </td>
            <td class="actions">
              <a href="javascript:void(0)" @click="openEdit(row)">编辑登记</a>
              <a href="javascript:void(0)" @click="goReminder(row)">提醒设置</a>
              <a href="javascript:void(0)" @click="openAdherence(row)">依从性</a>
            </td>
          </tr>
          <tr v-if="!loading && list.length === 0">
            <td colspan="8" style="text-align:center;color:var(--c-text-3);padding:32px 0">暂无用药记录</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="pager">
      共 {{ total }} 条
      <div class="spacer" />
      <button :disabled="query.page <= 1" @click="goPage(query.page - 1)">上一页</button>
      <span>{{ query.page }} / {{ totalPage() }}</span>
      <button :disabled="query.page >= totalPage()" @click="goPage(query.page + 1)">下一页</button>
    </div>
  </div>

  <el-dialog
    v-model="dialogVisible"
    :title="editingId ? '编辑用药登记' : '登记用药'"
    width="480px"
  >
    <div class="field">
      <label>患者<span class="req">*</span></label>
      <el-select
        v-model="form.patientId"
        filterable
        remote
        :remote-method="searchPatients"
        :loading="patientLoading"
        :disabled="!!editingId"
        placeholder="输入姓名 / 档案号搜索在管患者"
        style="width: 100%"
      >
        <el-option
          v-for="p in patientOpts"
          :key="p.id"
          :value="p.id"
          :label="`${p.name}（${p.patientNo} · ${p.riskLevel}）`"
        />
      </el-select>
    </div>
    <div class="field">
      <label>药品名称<span class="req">*</span></label>
      <input v-model="form.drugName" class="input" maxlength="64" placeholder="如：苯磺酸氨氯地平片" />
    </div>
    <div style="display:flex; gap:12px">
      <div class="field" style="flex:1">
        <label>剂量<span class="req">*</span></label>
        <input v-model="form.dosage" class="input" maxlength="32" placeholder="如：5 mg" />
      </div>
      <div class="field" style="flex:1">
        <label>频次<span class="req">*</span></label>
        <input v-model="form.freq" class="input" maxlength="32" placeholder="如：每日 1 次" />
      </div>
    </div>
    <div style="display:flex; gap:12px">
      <div class="field" style="flex:1">
        <label>开始日期<span class="req">*</span></label>
        <el-date-picker v-model="form.startDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
      </div>
      <div class="field" style="flex:1">
        <label>结束日期</label>
        <el-date-picker v-model="form.endDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
      </div>
    </div>
    <div class="field">
      <label>依从性</label>
      <select v-model="form.adherenceLevel" class="select">
        <option value="">暂不评估</option>
        <option v-for="a in adherenceOptions" :key="a">{{ a }}</option>
      </select>
    </div>
    <div class="hint">涉及换药、停药请转家庭医生处理；结束日期仅在做停药/换药登记时填写。</div>
    <template #footer>
      <button class="btn" @click="dialogVisible = false">取消</button>
      <button class="btn btn-primary" :disabled="saving" @click="save">保存</button>
    </template>
  </el-dialog>

  <el-dialog v-model="adhVisible" title="服药依从性记录" width="560px">
    <div v-if="adhTarget" class="hint" style="margin-bottom:12px">
      {{ adhTarget.patientName }} · {{ adhTarget.drugName }} {{ adhTarget.dosage }} {{ adhTarget.freq }} · 随访时记录近 1 个月漏服、自行停药等情况，系统按规则计算依从性等级。
    </div>

    <div class="card" style="margin-bottom:12px">
      <div class="card-body" style="padding:10px 12px">
        <template v-if="adhCalc">
          <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">
            <span class="tag" :class="levelTags[adhCalc.suggestedLevel] || 'tag-plain'">
              <span class="dot" />建议等级：{{ adhCalc.suggestedLevel }}
            </span>
            <span class="hint">
              近 30 天提醒确认率：
              <b v-if="adhCalc.confirmRate30d !== null">{{ adhCalc.confirmRate30d }}%</b>
              <span v-else>暂无数据</span>
              （{{ adhCalc.reminderConfirmed30d }}/{{ adhCalc.reminderTotal30d }} 条）
            </span>
          </div>
          <div class="hint" style="margin-top:6px">计算依据：{{ adhCalc.ruleBasis }}</div>
        </template>
        <span v-else-if="adhCalcLoading" class="hint">规则计算中…</span>
      </div>
    </div>

    <div style="display:flex; gap:12px">
      <div class="field" style="flex:1">
        <label>近 30 天漏服次数<span class="req">*</span></label>
        <el-input-number v-model="adhForm.missedCount" :min="0" :max="999" style="width: 100%" />
      </div>
      <div class="field" style="flex:1">
        <label>是否自行停药<span class="req">*</span></label>
        <el-switch v-model="adhForm.stopFlag" active-text="自行停药" inactive-text="未停药" />
      </div>
    </div>
    <div class="field">
      <label>漏服/停药情况描述</label>
      <el-input
        v-model="adhForm.missedDetail"
        type="textarea"
        :rows="2"
        maxlength="128"
        show-word-limit
        placeholder="如：近 1 月漏服 3 次，多为晚间剂量；未自行停药"
      />
    </div>

    <div v-if="adhAnalysis || adhAnalysisLoading" class="card" style="margin-bottom:12px">
      <div class="card-body" style="padding:10px 12px">
        <template v-if="adhAnalysis">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px">
            <span class="tag tag-info"><span class="dot" />智能生成 · 仅供参考</span>
            <b>原因归类：{{ adhAnalysis.reasonCategory }}</b>
          </div>
          <div class="hint" style="line-height:1.7">
            近 30 天提醒确认率：{{ adhAnalysis.confirmRate30d === null ? '暂无数据' : adhAnalysis.confirmRate30d + '%（' + adhAnalysis.reminderConfirmed30d + '/' + adhAnalysis.reminderTotal30d + ' 条）' }}
            <template v-if="adhAnalysis.lastRecordDate">；最近依从性记录 {{ adhAnalysis.lastRecordDate }}，漏服 {{ adhAnalysis.lastMissedCount }} 次，等级 {{ adhAnalysis.currentLevel }}</template>
            <template v-if="adhAnalysis.lastFollowupDate">；最近随访 {{ adhAnalysis.lastFollowupDate }}（{{ adhAnalysis.lastFollowupCompliance }}）</template>
            <template v-if="adhAnalysis.metricText">；{{ adhAnalysis.metricText }}</template>
          </div>
          <div style="margin-top:6px;line-height:1.7">沟通建议：{{ adhAnalysis.suggestion }}</div>
        </template>
        <span v-else class="hint">依从性分析生成中…</span>
      </div>
    </div>

    <div v-if="adhHistory.length" style="margin-top:6px">
      <div class="hint" style="margin-bottom:6px">近 10 次记录</div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr><th>记录日期</th><th>漏服次数</th><th>自行停药</th><th>等级</th><th>计算依据</th></tr>
          </thead>
          <tbody>
            <tr v-for="h in adhHistory" :key="h.id">
              <td class="num">{{ h.recordDate }}</td>
              <td class="num">{{ h.missedCount }}</td>
              <td>{{ h.stopFlag ? '是' : '否' }}</td>
              <td>
                <span class="tag" :class="levelTags[h.levelResult] || 'tag-plain'">
                  <span class="dot" />{{ h.levelResult }}
                </span>
              </td>
              <td class="hint">{{ h.ruleBasis }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <template #footer>
      <button class="btn" @click="adhVisible = false">取消</button>
      <button class="btn btn-primary" :disabled="adhSaving || adhCalcLoading" @click="saveAdherence">保存记录</button>
    </template>
  </el-dialog>
</template>
