<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { dictOptions, loadDicts } from '@/utils/dict'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import ChartBox from '@/components/ChartBox.vue'
import {
  alertDetailApi,
  alertStatisticsApi,
  dispatchAlertApi,
  handleAlertApi,
  listAlertRulesApi,
  pageAlertsApi,
  updateAlertRuleApi
} from '@/api/alert'
import { listDoctorsApi } from '@/api/meta'
import { useUserStore } from '@/stores/user'

const userStore = useUserStore()
const canHandle = computed(() => userStore.hasPerm('alert:handle'))
const canRule = computed(() => userStore.hasPerm('alert:rule:edit'))

const route = useRoute()
const tab = ref(route.query.tab === 'rules' ? 'rules' : 'list')

const level = ref('')
const handleStatus = ref('')
const page = ref(1)
const size = ref(10)
const total = ref(0)
const list = ref([])
const loading = ref(false)

const statistics = ref(null)
const rules = ref([])
const doctors = ref([])

const handleVisible = ref(false)
const detailVisible = ref(false)
const dispatchVisible = ref(false)
const ruleVisible = ref(false)
const current = ref(null)
const detail = ref(null)
const saving = ref(false)

const handleForm = reactive({
  handleStatus: '已闭环',
  handleNote: '',
  nextPlanDate: '',
  needReferral: false
})

const dispatchForm = reactive({
  handlerId: null,
  deadline: ''
})

const ruleForm = reactive({
  id: null,
  metricType: '',
  upperLimit: null,
  lowerLimit: null,
  level: '较重',
  windowDays: 1
})

const FALLBACK_LEVELS = ['一般', '较重', '紧急']
const levelOptions = ref([...FALLBACK_LEVELS])
loadDicts().then(() => {
  const opts = dictOptions('alert_level').map((o) => o.value)
  if (opts.length) levelOptions.value = opts
})
const statusOptions = ['待处置', '处置中', '已闭环']

function levelTag(levelValue) {
  if (levelValue === '紧急') return 'tag-critical'
  if (levelValue === '较重') return 'tag-high'
  return 'tag-mid'
}

function statusTag(status) {
  if (status === '已闭环') return 'tag-low'
  if (status === '处置中') return 'tag-mid'
  return 'tag-high'
}

/** 后端返回 ISO 时间（含 T），统一转换为“YYYY-MM-DD HH:mm”展示 */
function fmtTime(value) {
  if (!value) return '—'
  return String(value).replace('T', ' ').slice(0, 16)
}

async function loadList() {
  loading.value = true
  try {
    const data = await pageAlertsApi({
      level: level.value || undefined,
      handleStatus: handleStatus.value || undefined,
      page: page.value,
      size: size.value
    })
    list.value = data?.list || []
    total.value = data?.total || 0
  } finally {
    loading.value = false
  }
}

async function loadStatistics() {
  try {
    statistics.value = await alertStatisticsApi()
  } catch (e) {
    statistics.value = null
  }
}

async function loadRules() {
  try {
    rules.value = await listAlertRulesApi()
  } catch (e) {
    rules.value = []
  }
}

async function loadDoctors() {
  try {
    doctors.value = await listDoctorsApi()
  } catch (e) {
    doctors.value = []
  }
}

function search() {
  page.value = 1
  loadList()
}

watch(page, loadList)
watch(tab, (value) => {
  if (value === 'rules') loadRules()
})
// 从侧边栏「预警规则」进入时只改 query，需要同步切换 Tab
watch(
  () => route.query.tab,
  (value) => {
    tab.value = value === 'rules' ? 'rules' : 'list'
  }
)

function openHandle(row) {
  current.value = row
  handleForm.handleStatus = '已闭环'
  handleForm.handleNote = ''
  handleForm.nextPlanDate = ''
  handleForm.needReferral = false
  handleVisible.value = true
}

async function submitHandle() {
  if (handleForm.handleStatus === '已闭环' && !handleForm.handleNote.trim()) {
    ElMessage.warning('闭环前须填写处置说明')
    return
  }
  saving.value = true
  try {
    await handleAlertApi(current.value.id, {
      handleStatus: handleForm.handleStatus,
      handleNote: handleForm.handleNote,
      nextPlanDate: handleForm.nextPlanDate || undefined,
      needReferral: handleForm.needReferral
    })
    ElMessage.success('处置结果已保存')
    handleVisible.value = false
    await Promise.all([loadList(), loadStatistics()])
  } finally {
    saving.value = false
  }
}

function openDispatch(row) {
  current.value = row
  dispatchForm.handlerId = null
  dispatchForm.deadline = ''
  dispatchVisible.value = true
}

async function submitDispatch() {
  if (!dispatchForm.handlerId) {
    ElMessage.warning('请选择处置人')
    return
  }
  saving.value = true
  try {
    await dispatchAlertApi(current.value.id, {
      handlerId: dispatchForm.handlerId,
      deadline: dispatchForm.deadline || undefined
    })
    ElMessage.success('已分派')
    dispatchVisible.value = false
    loadList()
  } finally {
    saving.value = false
  }
}

async function openDetail(row) {
  current.value = row
  detailVisible.value = true
  detail.value = null
  try {
    detail.value = await alertDetailApi(row.id)
  } catch (e) {
    detail.value = null
  }
}

function openRule(row) {
  ruleForm.id = row.id
  ruleForm.metricType = row.metricType
  ruleForm.upperLimit = Number(row.upperLimit)
  ruleForm.lowerLimit = Number(row.lowerLimit)
  ruleForm.level = row.level
  ruleForm.windowDays = row.windowDays
  ruleVisible.value = true
}

async function submitRule() {
  saving.value = true
  try {
    await updateAlertRuleApi(ruleForm.id, {
      upperLimit: Number(ruleForm.upperLimit),
      lowerLimit: Number(ruleForm.lowerLimit),
      level: ruleForm.level,
      windowDays: Number(ruleForm.windowDays)
    })
    ElMessage.success('预警规则已更新')
    ruleVisible.value = false
    loadRules()
  } finally {
    saving.value = false
  }
}

const levelOption = computed(() => {
  const s = statistics.value
  if (!s?.byLevel?.length) return {}
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: 36, right: 16, top: 24, bottom: 26 },
    xAxis: { type: 'category', data: s.byLevel.map((i) => i.level) },
    yAxis: { type: 'value' },
    series: [
      {
        type: 'bar',
        barWidth: 30,
        itemStyle: { color: '#1D6FB8' },
        label: { show: true, position: 'top' },
        data: s.byLevel.map((i) => i.total)
      }
    ]
  }
})

const typeOption = computed(() => {
  const s = statistics.value
  if (!s?.byType?.length) return {}
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: 36, right: 16, top: 24, bottom: 26 },
    xAxis: { type: 'category', data: s.byType.map((i) => i.type) },
    yAxis: { type: 'value' },
    series: [
      {
        type: 'bar',
        barWidth: 30,
        itemStyle: { color: '#D08A24' },
        label: { show: true, position: 'top' },
        data: s.byType.map((i) => i.total)
      }
    ]
  }
})

onMounted(() => {
  loadList()
  loadStatistics()
  loadDoctors()
  if (tab.value === 'rules') loadRules()
})
</script>

<template>
  <div class="page-head">
    <div>
      <div class="crumb">首页 / 预警干预</div>
      <h1>预警干预</h1>
      <div class="sub">指标异常、失访与漏服三类信号统一生成预警，按等级分派并跟踪闭环。</div>
      <span class="owner">唐鑫 · F6-01 ~ F6-05</span>
    </div>
    <div class="spacer" />
    <button class="btn" @click="loadStatistics(); loadList()">刷新</button>
  </div>

  <div class="grid g4" v-if="statistics">
    <div class="stat">
      <div class="label">预警总数</div>
      <div class="value">{{ statistics.total ?? 0 }}<small>条</small></div>
      <div class="foot">按触发日期统计</div>
    </div>
    <div class="stat">
      <div class="label">已闭环</div>
      <div class="value">{{ statistics.closed ?? 0 }}<small>条</small></div>
      <div class="foot">关闭后计入闭环统计</div>
    </div>
    <div class="stat">
      <div class="label">闭环率</div>
      <div class="value" :style="{ color: (statistics.closureRate ?? 0) < 90 ? '#CE453F' : '#2E9E5B' }">
        {{ statistics.closureRate ?? 0 }}<small>%</small>
      </div>
      <div class="foot">目标：≥90%</div>
    </div>
    <div class="stat">
      <div class="label">平均响应时长</div>
      <div class="value">{{ statistics.avgResponseHours ?? '—' }}<small>小时</small></div>
      <div class="foot">从生成到首次处置</div>
    </div>
  </div>

  <div class="split">
    <div class="card">
      <div class="card-head"><h3>按等级分布</h3></div>
      <div class="card-body">
        <ChartBox :option="levelOption" :height="200" empty-text="暂无预警数据" />
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h3>按类型分布</h3></div>
      <div class="card-body">
        <ChartBox :option="typeOption" :height="200" empty-text="暂无预警数据" />
      </div>
    </div>
  </div>

  <div class="card">
    <div class="tabs">
      <button :class="{ active: tab === 'list' }" @click="tab = 'list'">预警列表</button>
      <button :class="{ active: tab === 'rules' }" @click="tab = 'rules'">预警规则</button>
    </div>

    <template v-if="tab === 'list'">
      <div class="filter">
        <div class="f">
          <label>等级</label>
          <el-select v-model="level" clearable placeholder="全部" style="width: 130px">
            <el-option v-for="l in levelOptions" :key="l" :label="l" :value="l" />
          </el-select>
        </div>
        <div class="f">
          <label>处置状态</label>
          <el-select v-model="handleStatus" clearable placeholder="全部" style="width: 140px">
            <el-option v-for="s in statusOptions" :key="s" :label="s" :value="s" />
          </el-select>
        </div>
        <div class="spacer" />
        <button class="btn btn-primary" @click="search">查询</button>
      </div>

      <div class="table-wrap" v-loading="loading">
        <table class="table">
          <thead>
            <tr>
              <th>触发日期</th><th>患者</th><th>类型</th><th>等级</th><th>触发原因</th>
              <th>处置人</th><th>状态</th><th>时限</th><th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in list" :key="row.id" :class="{ 'danger-row': row.overdue }">
              <td>{{ row.triggerDate }}</td>
              <td>{{ row.patientName }}</td>
              <td>{{ row.alertType }}</td>
              <td><span class="tag" :class="levelTag(row.level)">{{ row.level }}</span></td>
              <td style="max-width: 300px">{{ row.triggerReason }}</td>
              <td class="muted">{{ row.handlerName || '未分派' }}</td>
              <td><span class="tag" :class="statusTag(row.handleStatus)">{{ row.handleStatus }}</span></td>
              <td class="num muted">{{ fmtTime(row.deadline) }}</td>
              <td class="actions">
                <a href="javascript:void(0)" @click="openDetail(row)">详情</a>
                <a v-if="canHandle && row.handleStatus !== '已闭环'" href="javascript:void(0)" @click="openHandle(row)">处置</a>
                <a v-if="canHandle && row.handleStatus !== '已闭环'" href="javascript:void(0)" @click="openDispatch(row)">分派</a>
              </td>
            </tr>
            <tr v-if="!list.length">
              <td colspan="9"><div class="empty"><div class="box">∅</div>暂无预警记录</div></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="pager">
        <span>共 {{ total }} 条</span>
        <div class="spacer" />
        <el-pagination v-model:current-page="page" :page-size="size" :total="total" layout="prev, pager, next" small background />
      </div>
    </template>

    <template v-else>
      <div class="card-body" style="padding-bottom: 0">
        <div class="callout warn">
          <span class="badge">规则说明</span>
          指标超出上限/下限时按「超出幅度 + 近期异常次数」定级：一般 48 小时、较重 24 小时、紧急 12 小时内处置；超时由定时任务升级提醒。
        </div>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr><th>病种</th><th>指标</th><th>下限</th><th>上限</th><th>预警等级</th><th>连续次数</th><th>状态</th><th>操作</th></tr>
          </thead>
          <tbody>
            <tr v-for="row in rules" :key="row.id">
              <td>{{ row.diseaseName }}</td>
              <td>{{ row.metricType }}</td>
              <td class="num">{{ row.lowerLimit }}</td>
              <td class="num">{{ row.upperLimit }}</td>
              <td><span class="tag" :class="levelTag(row.level)">{{ row.level }}</span></td>
              <td class="num">{{ row.windowDays }}</td>
              <td><span class="tag tag-low">{{ row.status }}</span></td>
              <td class="actions"><a v-if="canRule" href="javascript:void(0)" @click="openRule(row)">编辑</a><span v-else class="muted">只读</span></td>
            </tr>
            <tr v-if="!rules.length">
              <td colspan="8"><div class="empty"><div class="box">∅</div>暂无预警规则</div></td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>

  <!-- 处置 -->
  <el-dialog v-model="handleVisible" title="处置预警" width="540px" destroy-on-close>
    <div class="callout" style="margin-bottom: 14px" v-if="current">
      <span class="badge">{{ current.level }}</span>
      {{ current.patientName }} · {{ current.alertType }} · {{ current.triggerDate }}
    </div>
    <el-form label-width="92px" label-position="left">
      <el-form-item label="处置状态" required>
        <el-select v-model="handleForm.handleStatus" style="width: 100%">
          <el-option v-for="s in statusOptions" :key="s" :label="s" :value="s" />
        </el-select>
      </el-form-item>
      <el-form-item label="处置说明" :required="handleForm.handleStatus === '已闭环'">
        <el-input v-model="handleForm.handleNote" type="textarea" :rows="3" placeholder="记录联系情况、处置建议与转诊意见" />
      </el-form-item>
      <el-form-item label="下次随访">
        <el-date-picker v-model="handleForm.nextPlanDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" placeholder="可选，处置后生成复测任务" />
      </el-form-item>
      <el-form-item label="是否转诊">
        <el-switch v-model="handleForm.needReferral" />
        <span class="hint" style="margin-left: 8px">转诊意见须由家庭医生确认</span>
      </el-form-item>
    </el-form>
    <template #footer>
      <button class="btn" @click="handleVisible = false">取消</button>
      <button class="btn btn-primary" :disabled="saving" @click="submitHandle">保存</button>
    </template>
  </el-dialog>

  <!-- 分派 -->
  <el-dialog v-model="dispatchVisible" title="分派处置人" width="460px" destroy-on-close>
    <el-form label-width="92px" label-position="left">
      <el-form-item label="处置人" required>
        <el-select v-model="dispatchForm.handlerId" filterable style="width: 100%">
          <el-option v-for="d in doctors" :key="d.id" :label="`${d.name}（${d.title} · ${d.teamName}）`" :value="d.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="处置时限">
        <el-date-picker v-model="dispatchForm.deadline" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" style="width: 100%" placeholder="留空则按等级自动计算" />
      </el-form-item>
    </el-form>
    <template #footer>
      <button class="btn" @click="dispatchVisible = false">取消</button>
      <button class="btn btn-primary" :disabled="saving" @click="submitDispatch">确认分派</button>
    </template>
  </el-dialog>

  <!-- 详情 -->
  <el-drawer v-model="detailVisible" title="预警详情" size="440px">
    <template v-if="detail">
      <div class="grid g2" style="gap: 12px; margin-bottom: 16px">
        <div class="stat"><div class="label">等级</div><div class="value" style="font-size: 18px">{{ detail.level }}</div></div>
        <div class="stat"><div class="label">状态</div><div class="value" style="font-size: 18px">{{ detail.handleStatus }}</div></div>
      </div>
      <p><b>患者：</b>{{ detail.patientName }}</p>
      <p><b>触发原因：</b>{{ detail.triggerReason }}</p>
      <p><b>处置人：</b>{{ detail.handlerName || '未分派' }}</p>
      <p><b>处置时限：</b>{{ fmtTime(detail.deadline) }} <span v-if="detail.overdue" class="tag tag-high">已超时</span></p>
      <p><b>处置说明：</b>{{ detail.handleNote || '—' }}</p>
      <p><b>响应时长：</b>{{ detail.responseHours ?? '—' }} 小时</p>
      <p><b>闭环时间：</b>{{ fmtTime(detail.closedAt) }}</p>
      <div class="hint" style="margin-top: 12px">预警关闭后计入闭环统计，超时未处置由定时任务升级提醒社区管理者。</div>
    </template>
    <div v-else class="empty"><div class="box">!</div>加载中…</div>
  </el-drawer>

  <!-- 规则编辑 -->
  <el-dialog v-model="ruleVisible" title="编辑预警规则" width="460px" destroy-on-close>
    <el-form label-width="96px" label-position="left">
      <el-form-item label="指标">
        <el-input v-model="ruleForm.metricType" disabled />
      </el-form-item>
      <el-form-item label="下限">
        <el-input v-model.number="ruleForm.lowerLimit" type="number" />
      </el-form-item>
      <el-form-item label="上限">
        <el-input v-model.number="ruleForm.upperLimit" type="number" />
      </el-form-item>
      <el-form-item label="预警等级">
        <el-select v-model="ruleForm.level" style="width: 100%">
          <el-option v-for="l in levelOptions" :key="l" :label="l" :value="l" />
        </el-select>
      </el-form-item>
      <el-form-item label="连续次数">
        <el-input v-model.number="ruleForm.windowDays" type="number" min="1" />
        <div class="hint">近 N 天重复异常时升级为较重预警</div>
      </el-form-item>
    </el-form>
    <template #footer>
      <button class="btn" @click="ruleVisible = false">取消</button>
      <button class="btn btn-primary" :disabled="saving" @click="submitRule">保存</button>
    </template>
  </el-dialog>
</template>
