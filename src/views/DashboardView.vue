<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { healthApi } from '@/api/health'
import { listPatientsApi } from '@/api/patient'
import { pageTasks, taskSummary } from '@/api/followupTask'
import { alertStatisticsApi, pageAlertsApi } from '@/api/alert'
import StatCard from '@/components/StatCard.vue'
import ChartBox from '@/components/ChartBox.vue'

const router = useRouter()

const online = ref(null)
const loading = ref(false)
const patientsTotal = ref(0)
const summary = ref({ pending: 0, todayDue: 0, overdue: 0, finishedThisMonth: 0, pendingReview: 0 })
const alertStats = ref({ total: 0, closed: 0, closureRate: 0, avgResponseHours: 0, byLevel: [], byType: [] })
const riskRows = ref([])
const pendingTasks = ref([])
const latestAlerts = ref([])

const alertPending = computed(() => {
  const total = Number(alertStats.value.total || 0)
  const closed = Number(alertStats.value.closed || 0)
  return Math.max(total - closed, 0)
})

const closureRateText = computed(() => {
  const v = alertStats.value.closureRate
  if (v === null || v === undefined) return '—'
  return `${v}%`
})

const riskTag = (level) => ({
  低危: 'tag-low', 中危: 'tag-mid', 高危: 'tag-high', 极高危: 'tag-critical'
}[level] || 'tag-plain')

const alertLevelTag = (level) => ({
  紧急: 'tag-critical', 较重: 'tag-high', 一般: 'tag-mid'
}[level] || 'tag-plain')

const alertStatusTag = (status) => ({
  待处置: 'tag-high', 处置中: 'tag-mid', 已闭环: 'tag-low'
}[status] || 'tag-plain')

/** 预警等级分布：总数 + 已闭环 双系列柱状图 */
const levelOption = computed(() => {
  const rows = alertStats.value.byLevel || []
  if (!rows.length) return null
  return {
    tooltip: { trigger: 'axis' },
    legend: { bottom: 0 },
    grid: { left: 44, right: 16, top: 20, bottom: 44 },
    xAxis: { type: 'category', data: rows.map((r) => r.level) },
    yAxis: { type: 'value', minInterval: 1 },
    series: [
      { name: '预警总数', type: 'bar', barMaxWidth: 26, data: rows.map((r) => r.total) },
      { name: '已闭环', type: 'bar', barMaxWidth: 26, data: rows.map((r) => r.closed) }
    ]
  }
})

/** 在管患者风险分层分布：环形图（按患者当前分层统计） */
const riskOrder = ['低危', '中危', '高危', '极高危']
const riskOption = computed(() => {
  const rows = riskRows.value
  if (!rows.length) return null
  return {
    tooltip: { trigger: 'item' },
    legend: { bottom: 0 },
    series: [{
      name: '风险分层',
      type: 'pie',
      radius: ['42%', '66%'],
      center: ['50%', '44%'],
      data: rows.map((r) => ({ name: r.name, value: r.value })),
      label: { formatter: '{b}: {c} 人' }
    }]
  }
})

async function load() {
  loading.value = true
  const [p, s, a, t, pl] = await Promise.allSettled([
    listPatientsApi({ page: 1, size: 100, status: '在管' }),
    taskSummary(),
    alertStatisticsApi(),
    pageTasks({ page: 1, size: 5, status: '待执行' }),
    pageAlertsApi({ page: 1, size: 5 })
  ])
  if (p.status === 'fulfilled' && p.value) {
    patientsTotal.value = p.value.total || 0
    const list = p.value.list || []
    const counter = {}
    list.forEach((it) => { counter[it.riskLevel] = (counter[it.riskLevel] || 0) + 1 })
    riskRows.value = riskOrder.filter((k) => counter[k]).map((k) => ({ name: k, value: counter[k] }))
  }
  if (s.status === 'fulfilled' && s.value) summary.value = { ...summary.value, ...s.value }
  if (a.status === 'fulfilled' && a.value) alertStats.value = { ...alertStats.value, ...a.value }
  if (t.status === 'fulfilled' && t.value) pendingTasks.value = t.value.list || []
  if (pl.status === 'fulfilled' && pl.value) latestAlerts.value = pl.value.list || []
  loading.value = false
}

async function refresh() {
  await load()
  ElMessage.success('工作台数据已刷新')
}

function goTasks() {
  router.push('/tasks')
}

function goAlerts() {
  router.push('/alerts')
}

onMounted(async () => {
  try {
    await healthApi()
    online.value = true
  } catch (e) {
    online.value = false
  }
  load()
})
</script>

<template>
  <div class="page-head">
    <div>
      <div class="crumb">首页 / 随访工作台</div>
      <h1>随访工作台</h1>
      <div class="sub">今天要做什么、辖区现在怎么样：一屏看清待随访任务与预警处置情况。</div>
    </div>
    <div class="spacer" />
    <span v-if="online === true" class="tag tag-low"><span class="dot" />后端已连通</span>
    <span v-else-if="online === false" class="tag tag-high"><span class="dot" />后端未连通</span>
    <button class="btn" :disabled="loading" @click="refresh">刷新</button>
  </div>

  <!-- 统计卡 -->
  <div class="grid" style="grid-template-columns: repeat(4, 1fr); margin-bottom: 16px">
    <StatCard label="在管患者" :value="patientsTotal" unit="人" foot="按当前账号数据范围统计" />
    <StatCard
      label="待执行随访"
      :value="summary.pending"
      unit="条"
      :foot="`今日到期 ${summary.todayDue} 条 · 本月已完成 ${summary.finishedThisMonth} 条`"
    />
    <StatCard
      label="逾期未随访"
      :value="summary.overdue"
      unit="条"
      :foot="summary.overdue > 0 ? '请尽快处理逾期任务' : '暂无逾期任务'"
      :trend="summary.overdue > 0 ? '需关注' : ''"
    />
    <StatCard
      label="待处置预警"
      :value="alertPending"
      unit="条"
      :foot="`闭环率 ${closureRateText} · 平均响应 ${alertStats.avgResponseHours ?? 0} 小时`"
    />
  </div>

  <!-- 待办 + 最新预警 -->
  <div class="grid" style="grid-template-columns: 1.15fr 1fr; gap: 16px; margin-bottom: 16px">
    <div class="card" style="margin: 0">
      <div class="card-head">
        <h3>待执行随访</h3>
        <div class="spacer" />
        <span class="hint">按计划日期升序、风险等级降序</span>
        <button class="btn" style="margin-left: 12px" @click="goTasks">查看全部</button>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>患者</th>
              <th>病种</th>
              <th>计划日期</th>
              <th>风险</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="pendingTasks.length === 0">
              <td colspan="5">
                <div class="empty">
                  <div class="box">◌</div>
                  <div>暂无待执行随访任务</div>
                  <div class="hint">可在随访任务页「生成到期任务」或从健康档案「随访」发起</div>
                </div>
              </td>
            </tr>
            <tr v-for="t in pendingTasks" :key="t.id" style="cursor: pointer" @click="goTasks">
              <td><b>{{ t.patientName }}</b></td>
              <td>{{ t.diseaseName || '—' }}</td>
              <td class="num">{{ t.planDate }}</td>
              <td><span class="tag" :class="riskTag(t.riskLevel)"><span class="dot" />{{ t.riskLevel }}</span></td>
              <td>
                <span v-if="t.overdueDays > 0" class="tag tag-high"><span class="dot" />逾期 {{ t.overdueDays }} 天</span>
                <span v-else-if="t.planDate === new Date().toISOString().slice(0, 10)" class="tag tag-mid"><span class="dot" />今日到期</span>
                <span v-else class="tag tag-info"><span class="dot" />待执行</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="card" style="margin: 0">
      <div class="card-head">
        <h3>最新预警</h3>
        <div class="spacer" />
        <button class="btn" @click="goAlerts">预警干预</button>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>患者</th>
              <th>类型</th>
              <th>等级</th>
              <th>状态</th>
              <th>触发日期</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="latestAlerts.length === 0">
              <td colspan="5">
                <div class="empty">
                  <div class="box">◌</div>
                  <div>暂无预警</div>
                  <div class="hint">录入异常指标会自动生成预警</div>
                </div>
              </td>
            </tr>
            <tr v-for="a in latestAlerts" :key="a.id" style="cursor: pointer" @click="goAlerts">
              <td><b>{{ a.patientName }}</b></td>
              <td>{{ a.alertType || '—' }}</td>
              <td><span class="tag" :class="alertLevelTag(a.level)"><span class="dot" />{{ a.level }}</span></td>
              <td><span class="tag" :class="alertStatusTag(a.handleStatus)"><span class="dot" />{{ a.handleStatus }}</span></td>
              <td class="num">{{ a.triggerDate }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>

  <!-- 预警分布图表 -->
  <div class="grid" style="grid-template-columns: 1fr 1fr; gap: 16px">
    <div class="card" style="margin: 0">
      <div class="card-head">
        <h3>预警等级分布</h3>
        <div class="spacer" />
        <span class="hint">共 {{ alertStats.total }} 条预警</span>
      </div>
      <div class="card-body">
        <ChartBox :option="levelOption" :loading="loading" :height="260" empty-text="暂无预警数据" />
      </div>
    </div>
    <div class="card" style="margin: 0">
      <div class="card-head">
        <h3>在管患者风险分层分布</h3>
        <div class="spacer" />
        <span class="hint">共 {{ patientsTotal }} 名在管患者</span>
      </div>
      <div class="card-body">
        <ChartBox :option="riskOption" :loading="loading" :height="260" empty-text="暂无患者数据" />
      </div>
    </div>
  </div>
</template>
