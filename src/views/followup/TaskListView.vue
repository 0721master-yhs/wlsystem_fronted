<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { pageTasks, taskSummary } from '@/api/followupTask'

/* ---------------- 统计卡 ---------------- */
const summary = ref({ pending: 0, todayDue: 0, overdue: 0, finishedThisMonth: 0, pendingReview: 0 })

async function loadSummary() {
  summary.value = (await taskSummary()) || summary.value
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
const query = reactive({ riskLevel: '', way: '', executorId: '', keyword: '', page: 1, size: 10 })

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
}

function reset() {
  query.riskLevel = ''
  query.way = ''
  query.executorId = ''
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
  ElMessage.info('随访执行表单由 F4-02/F4-03 交付，当前版本仅提供任务清单')
}

onMounted(() => {
  loadSummary()
  load()
})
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
</template>
