<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { pageTasks, recordReviewList, reviewRecord, taskSummary } from '@/api/followupTask'
import { generateTasksApi } from '@/api/followup'
import { useUserStore } from '@/stores/user'

const userStore = useUserStore()
const route = useRoute()
import { completeTask, downloadAttachment, listAttachments, summaryDraft, taskDetail, taskScript, uploadAttachment } from '@/api/followupExecute'

/* ---------------- 统计卡 ---------------- */
const summary = ref({ pending: 0, todayDue: 0, overdue: 0, finishedThisMonth: 0, pendingReview: 0 })

async function loadSummary() {
  summary.value = (await taskSummary({ mine: query.mine || undefined })) || summary.value
}

/* ---------------- 列表（tabs + 筛选） ---------------- */
// tab 视图 → 查询参数组合
const TABS = [
  { key: 'pending', label: '待执行', params: { status: '待执行' } },
  { key: 'today', label: '今日到期', params: { status: '待执行', today: true } },
  { key: 'overdue', label: '逾期', params: { status: '待执行', overdue: true } },
  { key: 'done', label: '已完成', params: { status: '已完成' } }
]

const activeTab = ref('pending')
const loading = ref(false)
const total = ref(0)
const list = ref([])
const query = reactive({ riskLevel: '', way: '', executorId: '', mine: false, keyword: '', page: 1, size: 10 })

const riskTags = { 低危: 'tag-low', 中危: 'tag-mid', 高危: 'tag-high', 极高危: 'tag-critical' }

const tabMeta = computed(() => TABS.find((t) => t.key === activeTab.value))

async function load() {
  loading.value = true
  try {
    const params = {
      ...tabMeta.value.params,
      riskLevel: query.riskLevel || undefined,
      way: query.way || undefined,
      executorId: query.executorId || undefined,
      mine: query.mine || undefined,
      keyword: query.keyword || undefined,
      page: query.page,
      size: query.size
    }
    if (params.today) {
      delete params.today
      params.date = new Date().toISOString().slice(0, 10)
    }
    const data = await pageTasks(params)
    list.value = data.list || []
    total.value = data.total || 0
  } finally {
    loading.value = false
  }
}

function switchTab(key) {
  activeTab.value = key
  query.page = 1
  load()
}

function search() {
  query.page = 1
  load()
  loadSummary()
}

function reset() {
  query.riskLevel = ''
  query.way = ''
  query.executorId = ''
  query.mine = false
  query.keyword = ''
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

/** 状态列：待执行 / 逾期 N 天（红） */
function statusText(row) {
  if (row.overdueDays != null) return `逾期 ${row.overdueDays} 天`
  return row.status
}

function statusTag(row) {
  if (row.overdueDays != null) return 'tag-high'
  return row.status === '待执行' ? 'tag-info' : 'tag-low'
}

function isOverdue(row) {
  return row.overdueDays != null
}

function execTask(row) {
  openExecute(row)
}

/* ---------------- 执行随访抽屉（F4-02/F4-03） ---------------- */
const execVisible = ref(false)
const execLoading = ref(false)
const execSaving = ref(false)
const execDetail = ref(null)
const execForm = reactive({
  followupWay: '',
  content: '',
  metricSummary: '',
  medicationDesc: '',
  compliance: '',
  nextAdvice: ''
})
const execFile = ref(null)
const execUploading = ref(false)
const execScript = ref(null)
const execScriptLoading = ref(false)
const execDraft = ref(null)
const execDraftLoading = ref(false)

async function loadScript() {
  execScriptLoading.value = true
  try {
    execScript.value = await taskScript(execDetail.value.task.id)
  } finally {
    execScriptLoading.value = false
  }
}

async function loadDraft() {
  execDraftLoading.value = true
  try {
    execDraft.value = await summaryDraft(execDetail.value.task.id, { ...execForm })
    ElMessage.info('摘要草稿已生成，仅供确认参考；未采纳关闭抽屉即丢弃，不会入档')
  } finally {
    execDraftLoading.value = false
  }
}

/** 采纳草稿：填入随访内容并保留来源标注（TC-F4-05：采纳后才随记录入档） */
function adoptDraft() {
  execForm.content = execDraft.value.draftText
  ElMessage.success('已采纳摘要草稿并填入随访内容，提交后随记录入档')
}

/* ---------------- 记录复核（F4-05） ---------------- */
const reviewRows = ref([])
const reviewLoading = ref(false)
const reviewVisible = ref(false)
const reviewSaving = ref(false)
const reviewForm = reactive({ recordId: null, patientName: '', reviewStatus: '通过', reviewNote: '' })

const reviewTags = { 未复核: 'tag-plain', 通过: 'tag-low', 退回修改: 'tag-mid' }

async function loadReviews() {
  reviewLoading.value = true
  try {
    reviewRows.value = (await recordReviewList()) || []
  } finally {
    reviewLoading.value = false
  }
}

function completenessTag(c) {
  if (c >= 100) return 'tag-low'
  if (c >= 75) return 'tag-info'
  return 'tag-mid'
}

/** 复核入口仅家庭医生可见（护士无复核权限） */
function canReview() {
  return userStore.hasPerm('plan:edit')
}

function openPass(row) {
  reviewForm.recordId = row.recordId
  reviewForm.patientName = row.patientName
  reviewForm.reviewStatus = '通过'
  reviewForm.reviewNote = ''
  reviewVisible.value = true
}

function openReturn(row) {
  reviewForm.recordId = row.recordId
  reviewForm.patientName = row.patientName
  reviewForm.reviewStatus = '退回修改'
  reviewForm.reviewNote = ''
  reviewVisible.value = true
}

async function saveReview() {
  if (reviewForm.reviewStatus === '退回修改' && !reviewForm.reviewNote.trim()) {
    ElMessage.warning('退回修改必须填写复核意见')
    return
  }
  reviewSaving.value = true
  try {
    await reviewRecord(reviewForm.recordId, {
      reviewStatus: reviewForm.reviewStatus,
      reviewNote: reviewForm.reviewNote || null
    })
    ElMessage.success(reviewForm.reviewStatus === '退回修改' ? '已退回并通知执行人补充修改' : '复核通过')
    reviewVisible.value = false
    loadReviews()
  } finally {
    reviewSaving.value = false
  }
}

async function openExecute(row) {
  execDetail.value = null
  Object.assign(execForm, {
    followupWay: row.followupWay || '电话随访',
    content: '',
    metricSummary: '',
    medicationDesc: '',
    compliance: '',
    nextAdvice: ''
  })
  execFile.value = null
  execScript.value = null
  execDraft.value = null
  execVisible.value = true
  execLoading.value = true
  try {
    execDetail.value = await taskDetail(row.id)
  } finally {
    execLoading.value = false
  }
}

async function uploadFile() {
  if (!execFile.value) {
    ElMessage.warning('请选择附件（单个不超过 5MB）')
    return
  }
  if (execFile.value.size > 5 * 1024 * 1024) {
    ElMessage.warning('附件超过 5MB，已被拒绝')
    return
  }
  execUploading.value = true
  try {
    await uploadAttachment(execDetail.value.task.id, execFile.value)
    ElMessage.success('附件上传成功')
    execFile.value = null
    execDetail.value.attachments = await listAttachments(execDetail.value.task.id)
  } finally {
    execUploading.value = false
  }
}

async function downloadFile(att) {
  await downloadAttachment(att.id, att.fileName)
}

async function saveExecute() {
  if (!execForm.followupWay) {
    ElMessage.warning('请选择随访方式')
    return
  }
  if (!execForm.content || !execForm.content.trim()) {
    ElMessage.warning('请填写随访内容')
    return
  }
  if (!execForm.compliance) {
    ElMessage.warning('请选择服药依从性')
    return
  }
  execSaving.value = true
  try {
    await completeTask(execDetail.value.task.id, {
      followupWay: execForm.followupWay,
      content: execForm.content,
      metricSummary: execForm.metricSummary || null,
      medicationDesc: execForm.medicationDesc || null,
      compliance: execForm.compliance,
      nextAdvice: execForm.nextAdvice || null
    })
    ElMessage.success('随访记录已生成，任务已完成')
    execVisible.value = false
    load()
    loadSummary()
  } finally {
    execSaving.value = false
  }
}

onMounted(() => {
  // 从健康档案「随访」跳转过来时带 ?keyword=档案号，自动按该患者筛选
  if (route.query.keyword) {
    query.keyword = String(route.query.keyword)
  }
  loadSummary()
  load()
  loadReviews()
})

const generating = ref(false)

/** 按到期计划生成今日任务（F4 与 F3-02 衔接） */
async function generateTasks() {
  try {
    await ElMessageBox.confirm(
      '将扫描「执行中」且下次随访日期已到期（含未来 30 天）的计划，为每条计划生成一条随访任务；同一计划同一天不会重复生成。',
      '生成随访任务',
      { type: 'warning', confirmButtonText: '开始生成', cancelButtonText: '取消' }
    )
  } catch (e) {
    return
  }
  generating.value = true
  try {
    const res = await generateTasksApi({ days: 30 })
    ElMessage.success(res.message || '生成完成')
    await load()
    await loadSummary()
  } catch (e) {
    // 拦截器已提示
  } finally {
    generating.value = false
  }
}


</script>

<template>
  <div class="page-head">
    <div>
      <div class="crumb">首页 / 随访任务</div>
      <h1>随访任务</h1>
      <div class="sub">
        按日查看待随访任务（F4-01），按到期时间升序、风险等级降序排序；逾期任务标红并显示逾期天数，可筛选。
      </div>
    </div>
    <div class="spacer" />
    <button class="btn" :disabled="generating" @click="generateTasks">
      {{ generating ? '生成中…' : '生成到期任务' }}
    </button>
  </div>

  <div class="grid" style="grid-template-columns: repeat(4, 1fr); margin-bottom: 16px">
    <div class="stat">
      <div class="label">待执行</div>
      <div class="value">{{ summary.pending }}<small>条</small></div>
      <div class="foot">今日到期 {{ summary.todayDue }} 条</div>
    </div>
    <div class="stat">
      <div class="label">逾期</div>
      <div class="value">{{ summary.overdue }}<small>条</small></div>
      <div class="foot">逾期任务标红，需尽快处理</div>
    </div>
    <div class="stat">
      <div class="label">本月已完成</div>
      <div class="value">{{ summary.finishedThisMonth }}<small>条</small></div>
      <div class="foot">按完成日期统计</div>
    </div>
    <div class="stat">
      <div class="label">待复核</div>
      <div class="value">{{ summary.pendingReview }}<small>条</small></div>
      <div class="foot">家庭医生抽查（F4-05 交付）</div>
    </div>
  </div>

  <div class="card">
    <div class="tabs">
      <button
        v-for="t in TABS"
        :key="t.key"
        :class="{ active: activeTab === t.key }"
        @click="switchTab(t.key)"
      >
        {{ t.label }}
      </button>
    </div>
    <div class="filter">
      <div class="f">
        <label>随访方式</label>
        <select v-model="query.way" class="select">
          <option value="">全部</option>
          <option>电话随访</option>
          <option>门诊随访</option>
          <option>上门随访</option>
        </select>
      </div>
      <div class="f">
        <label>风险分层</label>
        <select v-model="query.riskLevel" class="select">
          <option value="">全部</option>
          <option>低危</option>
          <option>中危</option>
          <option>高危</option>
          <option>极高危</option>
        </select>
      </div>
      <div class="f">
        <label>患者</label>
        <input v-model="query.keyword" class="input" placeholder="姓名 / 档案号" @keyup.enter="search" />
      </div>
      <div class="f">
        <label>数据范围</label>
        <label class="check">
          <input v-model="query.mine" type="checkbox" @change="search" />
          只看我的
        </label>
      </div>
      <div class="spacer" />
      <button class="btn" @click="reset">重置</button>
      <button class="btn btn-primary" :disabled="loading" @click="search">查询</button>
    </div>

    <div class="table-wrap">
      <table class="table">
        <thead>
          <tr>
            <th>患者</th><th>风险分层</th><th>病种</th><th>任务类型</th><th>随访方式</th>
            <th>计划日期</th><th>执行人</th><th>状态</th><th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in list" :key="row.id" :class="{ 'danger-row': isOverdue(row) }">
            <td>
              <b>{{ row.patientName }}</b>
              <span class="hint" style="margin-left:6px">{{ row.gender || '—' }}<template v-if="row.age != null"> · {{ row.age }}</template></span>
            </td>
            <td>
              <span :class="['tag', riskTags[row.riskLevel] || 'tag-plain']"><span class="dot" />{{ row.riskLevel }}</span>
            </td>
            <td>{{ row.diseaseName || '—' }}</td>
            <td>{{ row.taskType }}</td>
            <td>{{ row.followupWay || '—' }}</td>
            <td class="num">{{ row.planDate }}</td>
            <td>{{ row.executorName || '—' }}</td>
            <td>
              <span :class="['tag', statusTag(row)]"><span class="dot" />{{ statusText(row) }}</span>
            </td>
            <td class="actions">
              <a href="javascript:void(0)" @click="execTask(row)">执行随访</a>
            </td>
          </tr>
          <tr v-if="!loading && list.length === 0">
            <td colspan="9" style="text-align:center;color:var(--c-text-3);padding:32px 0">当前视图暂无任务</td>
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

  <div class="card">
    <div class="card-head">
      <h3>随访记录复核（F4-05）</h3>
      <div class="spacer" />
      <span class="hint">近 30 天记录 · 完整率按内容字段非空占比计算 · 家庭医生抽查</span>
    </div>
    <div class="table-wrap">
      <table class="table">
        <thead>
          <tr>
            <th>患者</th><th>随访日期</th><th>方式</th><th>依从性</th><th>执行人</th>
            <th>完整率</th><th>复核状态</th><th>复核意见</th><th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in reviewRows" :key="row.recordId">
            <td><b>{{ row.patientName }}</b></td>
            <td class="num">{{ row.followupDate }}</td>
            <td>{{ row.followupWay }}</td>
            <td>{{ row.compliance }}</td>
            <td>{{ row.executorName || '—' }}</td>
            <td><span :class="['tag', completenessTag(row.completeness)]"><span class="dot" />{{ row.completeness }}%</span></td>
            <td>
              <span :class="['tag', reviewTags[row.reviewStatus] || 'tag-plain']"><span class="dot" />{{ row.reviewStatus }}</span>
            </td>
            <td class="hint">{{ row.reviewNote || '—' }}</td>
            <td class="actions">
              <template v-if="canReview()">
                <a href="javascript:void(0)" @click="openPass(row)">通过</a>
                <a href="javascript:void(0)" @click="openReturn(row)">退回修改</a>
              </template>
              <span v-else style="color:var(--c-text-3)">—</span>
            </td>
          </tr>
          <tr v-if="!reviewLoading && reviewRows.length === 0">
            <td colspan="9" style="text-align:center;color:var(--c-text-3);padding:32px 0">近 30 天暂无随访记录</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>

  <el-dialog v-model="reviewVisible" :title="`复核：${reviewForm.patientName}`" width="420px">
    <div class="field">
      <label>复核结论<span class="req">*</span></label>
      <select v-model="reviewForm.reviewStatus" class="select">
        <option>通过</option>
        <option>退回修改</option>
      </select>
    </div>
    <div class="field">
      <label>复核意见<span v-if="reviewForm.reviewStatus === '退回修改'" class="req">*</span></label>
      <el-input
        v-model="reviewForm.reviewNote"
        type="textarea"
        :rows="3"
        maxlength="255"
        placeholder="退回修改时必填，意见对执行护士可见"
      />
    </div>
    <template #footer>
      <button class="btn" @click="reviewVisible = false">取消</button>
      <button class="btn btn-primary" :disabled="reviewSaving" @click="saveReview">提交复核</button>
    </template>
  </el-dialog>

  <el-drawer v-model="execVisible" title="执行随访" size="560px">
    <template v-if="execLoading || !execDetail">
      <div class="hint">加载执行详情中…</div>
    </template>
    <template v-else>
      <div class="card" style="margin-bottom:12px">
        <div class="card-body" style="padding:10px 12px">
          <b>{{ execDetail.task.patientName }}</b>
          <span class="hint" style="margin-left:6px">
            {{ execDetail.task.patientNo }} · {{ execDetail.task.gender }} · {{ execDetail.task.age }} 岁 · {{ execDetail.task.riskLevel }}
          </span>
          <div class="hint" style="margin-top:4px">
            {{ execDetail.task.taskType }} · 计划 {{ execDetail.task.planDate }}
            <template v-if="execDetail.task.overdueDays != null"> · <span style="color:#C8453C">已逾期 {{ execDetail.task.overdueDays }} 天</span></template>
          </div>
        </div>
      </div>

      <div class="card" style="margin-bottom:12px">
        <div class="card-head"><h3>上次随访结论</h3></div>
        <div class="card-body" style="padding:10px 12px">
          <template v-if="execDetail.lastFollowup">
            <div class="hint" style="margin-bottom:6px">
              {{ execDetail.lastFollowup.followupDate }} · {{ execDetail.lastFollowup.followupWay }} · 依从性：{{ execDetail.lastFollowup.compliance }}
            </div>
            <div style="line-height:1.7">{{ execDetail.lastFollowup.content || '—' }}</div>
            <div class="hint" style="margin-top:4px">
              指标：{{ execDetail.lastFollowup.metricSummary || '—' }}；用药：{{ execDetail.lastFollowup.medicationDesc || '—' }}
            </div>
          </template>
          <div v-else class="hint">该患者暂无随访记录，本次为首次随访</div>
        </div>
      </div>

      <div class="card" style="margin-bottom:12px">
        <div class="card-head"><h3>本次需核实项</h3></div>
        <div class="card-body" style="padding:10px 12px">
          <ul style="margin:0;padding-left:18px;line-height:1.9">
            <li v-for="item in execDetail.checklist" :key="item">{{ item }}</li>
          </ul>
          <div class="hint" style="margin-top:6px">可按实际情况在随访内容中补充或跳过核实项</div>
        </div>
      </div>

      <div class="card" style="margin-bottom:12px">
        <div class="card-head"><h3>随访话术提纲（F4-04）</h3><div class="spacer" /><button class="btn btn-sm" :disabled="execScriptLoading" @click="loadScript">{{ execScript ? '重新生成' : '生成话术提纲' }}</button></div>
        <div v-if="execScript" class="card-body" style="padding:10px 12px">
          <el-input
            v-model="execScript.scriptText"
            type="textarea"
            :rows="8"
            placeholder="话术提纲可编辑"
          />
          <div class="hint" style="margin-top:4px">智能生成 · 可自由编辑，仅作随访辅助，不随记录入档</div>
        </div>
        <div v-else-if="execScriptLoading" class="card-body hint">话术提纲生成中…</div>
      </div>

      <div style="display:flex; gap:12px">
        <div class="field" style="flex:1">
          <label>随访方式<span class="req">*</span></label>
          <select v-model="execForm.followupWay" class="select">
            <option>电话随访</option>
            <option>门诊随访</option>
            <option>上门随访</option>
          </select>
        </div>
        <div class="field" style="flex:1">
          <label>服药依从性<span class="req">*</span></label>
          <select v-model="execForm.compliance" class="select">
            <option value="">请选择</option>
            <option>规律</option>
            <option>间断</option>
            <option>不服药</option>
          </select>
        </div>
      </div>
      <div class="field">
        <label>随访内容<span class="req">*</span></label>
        <el-input
          v-model="execForm.content"
          type="textarea"
          :rows="4"
          maxlength="2000"
          show-word-limit
          placeholder="电话沟通要点 / 查体要点与结论（必填）"
        />
      </div>

      <div class="card" style="margin-bottom:12px">
        <div class="card-head">
          <h3>摘要草稿（智能生成）</h3>
          <div class="spacer" />
          <button class="btn btn-sm" :disabled="execDraftLoading" @click="loadDraft">{{ execDraft ? '重新生成' : '生成摘要草稿' }}</button>
        </div>
        <div v-if="execDraft" class="card-body" style="padding:10px 12px">
          <div style="white-space:pre-wrap;line-height:1.7">{{ execDraft.draftText }}</div>
          <div style="margin-top:8px;display:flex;gap:8px;align-items:center">
            <button class="btn btn-sm btn-primary" @click="adoptDraft">采纳草稿</button>
            <span class="hint">不采纳直接关闭抽屉即丢弃，草稿不入档、不计入考核</span>
          </div>
        </div>
        <div v-else-if="execDraftLoading" class="card-body hint">摘要草稿生成中…</div>
        <div v-else class="card-body hint">先填写随访要点后点击生成（建议填好随访方式、依从性与要点）</div>
      </div>

      <div class="field">
        <label>指标摘要</label>
        <input v-model="execForm.metricSummary" class="input" maxlength="128" placeholder="如：血压 135/85 mmHg" />
      </div>
      <div class="field">
        <label>用药情况</label>
        <input v-model="execForm.medicationDesc" class="input" maxlength="128" placeholder="如：氨氯地平 5mg 每日 1 次，无漏服" />
      </div>
      <div class="field">
        <label>下次随访建议</label>
        <el-input
          v-model="execForm.nextAdvice"
          type="textarea"
          :rows="2"
          maxlength="500"
          placeholder="选填"
        />
      </div>

      <div class="field">
        <label>随访附件（检查报告照片等，单个 ≤5MB）</label>
        <input type="file" class="input" @change="execFile = $event.target.files[0] || null" />
        <div style="margin-top:6px">
          <button class="btn btn-sm" :disabled="execUploading" @click="uploadFile">上传附件</button>
        </div>
        <div v-if="execDetail.attachments && execDetail.attachments.length" class="hint" style="margin-top:6px">
          <div v-for="att in execDetail.attachments" :key="att.id" style="line-height:1.8">
            {{ att.fileName }}（{{ att.fileSize < 1024 ? att.fileSize + ' B' : Math.round(att.fileSize / 1024) + ' KB' }}）
            <a href="javascript:void(0)" @click="downloadFile(att)">下载</a>
          </div>
        </div>
      </div>

      <div class="hint" style="margin-top:8px">
        提交后生成随访记录并将任务置为已完成；同一任务不可重复提交。
      </div>
      <div style="display:flex; gap:8px; margin-top:12px">
        <div class="spacer" />
        <button class="btn" @click="execVisible = false">取消</button>
        <button class="btn btn-primary" :disabled="execSaving || execLoading" @click="saveExecute">提交随访</button>
      </div>
    </template>
  </el-drawer>
</template>
