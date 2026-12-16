<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  downloadImportTemplateApi,
  exportPatientsApi,
  exportSummaryApi,
  importPatientsApi,
  listPatientsApi
} from '@/api/patient'
import { dictOptions, loadDicts } from '@/utils/dict'
import { initiateFollowupApi } from '@/api/followupTask'
import PatientFormDrawer from './PatientFormDrawer.vue'
import PatientDetailDrawer from './PatientDetailDrawer.vue'

const route = useRoute()
const router = useRouter()
const formVisible = ref(false)
const detailVisible = ref(false)
const detailId = ref(null)
const editId = ref(null)
const loading = ref(false)
const rows = ref([])
const total = ref(0)

// 导入导出（F1-06）
const fileInput = ref(null)
const importVisible = ref(false)
const importing = ref(false)
const exportLoading = ref(false)
const importResult = ref(null)

const query = ref({
  page: 1,
  size: 10,
  keyword: '',
  riskLevel: '',
  status: ''
})

// 字典下发后覆盖；接口不可用时保留兜底常量，保证档案页仍能打开
const riskOptions = ref(['低危', '中危', '高危', '极高危'])
const statusOptions = ref(['在管', '失访', '转出'])

async function loadDictOptions() {
  await loadDicts()
  const risk = dictOptions('risk_level')
  if (risk.length > 0) riskOptions.value = risk.map((o) => o.value)
  const status = dictOptions('patient_status')
  if (status.length > 0) statusOptions.value = status.map((o) => o.value)
}

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / query.value.size)))
const pageNumbers = computed(() => {
  const pages = []
  const start = Math.max(1, query.value.page - 2)
  const end = Math.min(totalPages.value, start + 4)
  for (let p = start; p <= end; p += 1) pages.push(p)
  return pages
})

const riskClass = (level) => ({
  低危: 'tag-low',
  中危: 'tag-mid',
  高危: 'tag-high',
  极高危: 'tag-critical'
}[level] || 'tag-plain')

const statusClass = (status) => ({
  在管: 'tag-info',
  失访: 'tag-high',
  转出: 'tag-plain'
}[status] || 'tag-plain')

async function load() {
  loading.value = true
  try {
    const data = await listPatientsApi({
      page: query.value.page,
      size: query.value.size,
      keyword: query.value.keyword || undefined,
      riskLevel: query.value.riskLevel || undefined,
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
  query.value = { page: 1, size: 10, keyword: '', riskLevel: '', status: '' }
  load()
}

function goPage(page) {
  if (page < 1 || page > totalPages.value) return
  query.value.page = page
  load()
}

function changeSize(size) {
  query.value.size = size
  query.value.page = 1
  load()
}

function notReady(what) {
  ElMessage.info(`${what}将在下一步实现`)
}

// ---------------- 导入导出（F1-06） ----------------

/** 当前筛选条件（导出用，不带分页） */
function currentFilter() {
  return {
    keyword: query.value.keyword || undefined,
    riskLevel: query.value.riskLevel || undefined,
    status: query.value.status || undefined
  }
}

async function downloadTemplate() {
  try {
    await downloadImportTemplateApi()
    ElMessage.success('模板已下载，用 Excel 打开填写')
  } catch (e) {
    ElMessage.error(e?.message || '模板下载失败')
  }
}

function pickFile() {
  fileInput.value?.click()
}

async function onFilePicked(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  if (!/\.csv$/i.test(file.name)) {
    ElMessage.warning('请选择 CSV 文件（Excel 里「另存为 → CSV UTF-8」）')
    return
  }
  importing.value = true
  try {
    const data = await importPatientsApi(file)
    importResult.value = data
    importVisible.value = true
    if (data.committed) {
      ElMessage.success(data.message || `导入成功 ${data.imported} 条`)
      query.value.page = 1
      load()
    } else {
      ElMessage.warning(data.message || '有数据没通过校验，整批未导入')
    }
  } catch (e) {
    ElMessage.error(e?.message || '导入失败')
  } finally {
    importing.value = false
  }
}

async function exportList() {
  exportLoading.value = true
  try {
    await exportPatientsApi(currentFilter())
    ElMessage.success('已导出当前筛选结果')
  } catch (e) {
    ElMessage.error(e?.message || '导出失败')
  } finally {
    exportLoading.value = false
  }
}

async function exportSummary() {
  try {
    await ElMessageBox.confirm(
      '将导出「团队 × 风险分层」的档案数量统计，是否继续？',
      '导出统计报表',
      { confirmButtonText: '导出', cancelButtonText: '取消', type: 'info' }
    )
  } catch {
    return
  }
  try {
    await exportSummaryApi()
    ElMessage.success('统计报表已导出')
  } catch (e) {
    ElMessage.error(e?.message || '导出失败')
  }
}

function openDetail(row) {
  detailId.value = row.id
  detailVisible.value = true
}

function openCreate() {
  editId.value = null
  formVisible.value = true
}

function openEdit(row) {
  editId.value = row.id
  formVisible.value = true
}

/** 档案列表 → 发起随访：为患者生成今日待执行任务，并跳到随访任务页（按该患者筛选） */
async function initiateFollowup(row) {
  try {
    await ElMessageBox.confirm(
      `将为患者 ${row.name}（${row.patientNo}）发起一次随访，生成今日待执行的随访任务；若已有待执行任务会直接定位。`,
      '发起随访',
      { confirmButtonText: '发起随访', cancelButtonText: '取消', type: 'info' }
    )
  } catch {
    return
  }
  try {
    const data = await initiateFollowupApi(row.id)
    ElMessage.success(data.message || '已发起随访')
    router.push({ path: '/tasks', query: { keyword: row.patientNo } })
  } catch (e) {
    // 统一错误提示已由 axios 拦截器处理
  }
}

function onCreated(data) {
  ElMessage.success(`已建档：${data.name}（${data.patientNo}）`)
  editId.value = null
  query.value.page = 1
  load()
}

function onUpdated(data) {
  ElMessage.success(`档案已保存：${data.name}（${data.patientNo}）`)
  editId.value = null
  load()
}

onMounted(() => {
  if (route.query.keyword) {
    query.value.keyword = String(route.query.keyword)
  }
  load()
  loadDictOptions()
  if (route.query.new === '1') {
    formVisible.value = true
  }
  if (route.query.detail) {
    detailId.value = Number(route.query.detail)
    detailVisible.value = true
  }
})

// 顶部搜索框在本页再次搜索时，URL 变了但组件不重建，这里监听并重新加载
watch(() => route.query.keyword, (kw) => {
  if (kw !== undefined) {
    query.value.keyword = String(kw || '')
    query.value.page = 1
    load()
  }
})
</script>

<template>
  <div class="page-head">
    <div>
      <div class="crumb">首页 / 健康档案</div>
      <h1>健康档案</h1>
      <div class="sub">建档、病种登记、风险分层与调阅授权；未建年度计划的患者不会进入随访任务池。</div>
    </div>
    <div class="spacer" />
    <button class="btn" @click="exportSummary">统计报表</button>
    <button class="btn" :disabled="exportLoading" @click="exportList">
      {{ exportLoading ? '导出中…' : '导出' }}
    </button>
    <button class="btn" :disabled="importing" @click="pickFile">
      {{ importing ? '导入中…' : '导入' }}
    </button>
    <button class="btn" @click="downloadTemplate">下载模板</button>
    <button class="btn btn-primary" @click="openCreate">＋ 新建档案</button>
    <input ref="fileInput" type="file" accept=".csv" style="display: none" @change="onFilePicked" />
  </div>

  <div class="card">
    <div class="filter">
      <div class="f">
        <label>姓名 / 档案号</label>
        <input v-model="query.keyword" class="input" placeholder="支持模糊搜索" @keyup.enter="search" />
      </div>
      <div class="f">
        <label>风险分层</label>
        <select v-model="query.riskLevel" class="select">
          <option value="">全部</option>
          <option v-for="r in riskOptions" :key="r" :value="r">{{ r }}</option>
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
            <th>档案号</th>
            <th>姓名</th>
            <th>性别 · 年龄</th>
            <th>慢病病种</th>
            <th>风险分层</th>
            <th>责任医生</th>
            <th>最近随访</th>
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
                <div>没有符合条件的档案</div>
                <div class="hint">换个筛选条件，或新建一条档案</div>
              </div>
            </td>
          </tr>
          <tr v-for="row in rows" v-else :key="row.id">
            <td class="num">{{ row.patientNo }}</td>
            <td><b>{{ row.name }}</b></td>
            <td>{{ row.gender }} · {{ row.age ?? '—' }}</td>
            <td>{{ row.diseaseNames || '—' }}</td>
            <td><span class="tag" :class="riskClass(row.riskLevel)"><span class="dot" />{{ row.riskLevel }}</span></td>
            <td>{{ row.doctorName || '—' }}</td>
            <td class="muted">—</td>
            <td><span class="tag" :class="statusClass(row.status)"><span class="dot" />{{ row.status }}</span></td>
            <td class="actions">
              <a href="javascript:void(0)" @click="openDetail(row)">详情</a>
              <a v-perm="'task:exec'" href="javascript:void(0)" @click="initiateFollowup(row)">随访</a>
              <a v-perm="'patient:edit'" href="javascript:void(0)" @click="openEdit(row)">编辑</a>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="pager">
      <span>共 {{ total }} 条</span>
      <div class="spacer" />
      <span class="hint" style="margin-right: 8px">每页</span>
      <select class="select" style="width: 76px; height: 30px" :value="query.size" @change="changeSize(Number($event.target.value))">
        <option :value="10">10</option>
        <option :value="20">20</option>
        <option :value="50">50</option>
      </select>
      <button :disabled="query.page === 1" @click="goPage(query.page - 1)">‹</button>
      <button v-for="p in pageNumbers" :key="p" :class="{ active: p === query.page }" @click="goPage(p)">{{ p }}</button>
      <button :disabled="query.page >= totalPages" @click="goPage(query.page + 1)">›</button>
    </div>
  </div>

  <el-dialog v-model="importVisible" title="批量导入结果" width="720px">
    <div v-if="importResult">
      <p class="hint" style="margin-bottom: 12px">
        共 {{ importResult.total }} 行，成功 {{ importResult.imported }} 行，失败
        {{ importResult.failed }} 行。<span v-if="importResult.committed">整批已入库。</span>
        <span v-else>本次<b>未写入</b>任何数据，改好文件再导一次即可。</span>
      </p>
      <div v-if="importResult.errors?.length" class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th style="width: 80px">行号</th>
              <th style="width: 140px">姓名</th>
              <th>问题</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(err, i) in importResult.errors" :key="i">
              <td>{{ err.rowNo }}</td>
              <td>{{ err.name || '—' }}</td>
              <td>{{ err.message }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="importResult.failed > importResult.errors.length" class="hint">
        只列出前 {{ importResult.errors.length }} 条，其余同类错误请改完重传后再看。
      </p>
    </div>
    <template #footer>
      <button class="btn" @click="importVisible = false">关闭</button>
      <button v-if="importResult && !importResult.committed" class="btn btn-primary" @click="downloadTemplate">
        重新下载模板
      </button>
    </template>
  </el-dialog>

  <PatientFormDrawer v-model="formVisible" :patient-id="editId" @created="onCreated" @updated="onUpdated" />
  <PatientDetailDrawer v-model="detailVisible" :patient-id="detailId" @changed="load" />
</template>

<style scoped>
.pager .select {
  margin-right: 8px;
}
</style>
