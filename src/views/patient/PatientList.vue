<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { listPatientsApi } from '@/api/patient'
import { dictOptions, loadDicts } from '@/utils/dict'
import PatientFormDrawer from './PatientFormDrawer.vue'
import PatientDetailDrawer from './PatientDetailDrawer.vue'

const route = useRoute()
const router = useRouter()
const formVisible = ref(false)
const detailVisible = ref(false)
const detailId = ref(null)
const loading = ref(false)
const rows = ref([])
const total = ref(0)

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

function openDetail(row) {
  detailId.value = row.id
  detailVisible.value = true
}

function openCreate() {
  formVisible.value = true
}

function onCreated(data) {
  ElMessage.success(`已建档：${data.name}（${data.patientNo}）`)
  query.value.page = 1
  load()
}

onMounted(() => {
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
</script>

<template>
  <div class="page-head">
    <div>
      <div class="crumb">首页 / 健康档案</div>
      <h1>健康档案</h1>
      <div class="sub">建档、病种登记、风险分层与调阅授权；未建年度计划的患者不会进入随访任务池。</div>
    </div>
    <div class="spacer" />
    <button class="btn" @click="notReady('导出')">导出</button>
    <button class="btn btn-primary" @click="openCreate">＋ 新建档案</button>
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
              <a href="javascript:void(0)" @click="notReady('发起随访')">随访</a>
              <a href="javascript:void(0)" @click="notReady('编辑')">编辑</a>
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

  <PatientFormDrawer v-model="formVisible" @created="onCreated" />
  <PatientDetailDrawer v-model="detailVisible" :patient-id="detailId" @changed="load" />
</template>

<style scoped>
.pager .select {
  margin-right: 8px;
}
</style>
