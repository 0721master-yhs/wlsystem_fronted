<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { dictOptions, loadDicts } from '@/utils/dict'
import { ElMessage, ElMessageBox } from 'element-plus'
import PatientPicker from '@/components/PatientPicker.vue'
import ChartBox from '@/components/ChartBox.vue'
import {
  aiTrendApi,
  compareApi,
  createMetricApi,
  markAbnormalApi,
  pageMetricsApi,
  trendApi
} from '@/api/metric'
import { listDiseasesApi } from '@/api/meta'
import { useUserStore } from '@/stores/user'

const userStore = useUserStore()
const canEdit = computed(() => userStore.hasPerm('metric:edit'))

// 兜底常量：字典接口不可用时仍能录入（F1-06 字典被 F2 复用）
const FALLBACK_METRIC_TYPES = ['血压', '空腹血糖', '餐后血糖', '糖化血红蛋白', '体重', '体重指数', '心率']

const UNIT_MAP = {
  血压: 'mmHg',
  空腹血糖: 'mmol/L',
  餐后血糖: 'mmol/L',
  糖化血红蛋白: '%',
  体重: 'kg',
  体重指数: 'kg/m²',
  心率: '次/分'
}

const diseases = ref([])
const patientId = ref(null)
const patient = ref(null)
const metricType = ref('血压')
const months = ref(6)

const loading = ref(false)
const trend = ref(null)
const records = ref([])
const total = ref(0)
const page = ref(1)
const size = ref(10)

const compareDiseaseId = ref(null)
const quarter = ref(currentQuarter())
const compare = ref(null)

const dialogVisible = ref(false)
const submitting = ref(false)
const form = reactive({
  metricType: '血压',
  value: null,
  value2: null,
  unit: 'mmHg',
  measureDate: today(),
  measureWay: '随访测量'
})

const aiVisible = ref(false)
const aiLoading = ref(false)
const aiResult = ref(null)

const metricOptions = ref([...FALLBACK_METRIC_TYPES])
loadDicts().then(() => {
  const opts = dictOptions('metric_type').map((o) => o.value)
  if (opts.length) metricOptions.value = opts
})
const focusList = computed(() => compare.value?.focusList || [])
const isBp = computed(() => metricType.value === '血压')

function today() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function currentQuarter() {
  const d = new Date()
  return `${d.getFullYear()}Q${Math.floor(d.getMonth() / 3) + 1}`
}

function unitOf(type) {
  return UNIT_MAP[type] || ''
}

function displayValue(row) {
  if (row.value === null || row.value === undefined) return '—'
  return row.value2 === null || row.value2 === undefined ? `${row.value}` : `${row.value}/${row.value2}`
}

async function loadDiseases() {
  try {
    diseases.value = await listDiseasesApi()
    if (diseases.value.length) compareDiseaseId.value = diseases.value[0].id
  } catch (e) {
    diseases.value = []
  }
}

async function loadTrend() {
  if (!patientId.value) return
  loading.value = true
  try {
    trend.value = await trendApi({
      patientId: patientId.value,
      metricType: metricType.value,
      months: months.value
    })
  } finally {
    loading.value = false
  }
}

async function loadRecords() {
  if (!patientId.value) return
  const data = await pageMetricsApi({
    patientId: patientId.value,
    metricType: metricType.value,
    page: page.value,
    size: size.value
  })
  records.value = data?.list || []
  total.value = data?.total || 0
}

async function loadCompare() {
  if (!compareDiseaseId.value) return
  try {
    compare.value = await compareApi({ diseaseId: compareDiseaseId.value, quarter: quarter.value })
  } catch (e) {
    compare.value = null
  }
}

function refresh() {
  loadTrend()
  loadRecords()
}

function onPatientChange(p) {
  patient.value = p
  page.value = 1
  if (p) {
    refresh()
    loadCompare()
  } else {
    trend.value = null
    records.value = []
    total.value = 0
  }
}

watch([metricType, months], () => {
  page.value = 1
  refresh()
})

watch(page, loadRecords)
watch(compareDiseaseId, loadCompare)
watch(quarter, loadCompare)
watch(
  () => form.metricType,
  (type) => {
    form.unit = unitOf(type)
    if (type !== '血压') form.value2 = null
  }
)

function openEntry() {
  if (!patientId.value) {
    ElMessage.warning('请先选择患者')
    return
  }
  form.metricType = metricType.value
  form.value = null
  form.value2 = null
  form.unit = unitOf(metricType.value)
  form.measureDate = today()
  form.measureWay = '随访测量'
  dialogVisible.value = true
}

async function submit() {
  if (form.value === null || form.value === '') {
    ElMessage.warning('请输入指标值')
    return
  }
  if (form.metricType === '血压' && (form.value2 === null || form.value2 === '')) {
    ElMessage.warning('血压须同时录入收缩压与舒张压')
    return
  }
  submitting.value = true
  try {
    const res = await createMetricApi({
      patientId: patientId.value,
      diseaseId: compareDiseaseId.value || undefined,
      metricType: form.metricType,
      value: Number(form.value),
      value2: form.value2 === null || form.value2 === '' ? null : Number(form.value2),
      unit: form.unit,
      measureDate: form.measureDate,
      measureWay: form.measureWay
    })
    ElMessage.success(res?.message || '录入成功')
    dialogVisible.value = false
    refresh()
  } finally {
    submitting.value = false
  }
}

async function toggleAbnormal(row) {
  const next = row.abnormalFlag === 1 ? 0 : 1
  try {
    await ElMessageBox.confirm(
      next === 1 ? '确认将该记录标记为异常并进入预警待办？' : '确认取消该记录的异常标记？',
      '异常标记',
      { type: 'warning' }
    )
  } catch (e) {
    return
  }
  await markAbnormalApi(row.id, { abnormalFlag: next, remark: '人工复核' })
  ElMessage.success('异常标记已更新')
  refresh()
}

async function runAi() {
  if (!patientId.value) {
    ElMessage.warning('请先选择患者')
    return
  }
  aiVisible.value = true
  aiLoading.value = true
  aiResult.value = null
  try {
    aiResult.value = await aiTrendApi({
      patientId: patientId.value,
      diseaseId: compareDiseaseId.value || undefined
    })
  } catch (e) {
    aiResult.value = null
  } finally {
    aiLoading.value = false
  }
}

/* ================= 图表配置 ================= */

const trendOption = computed(() => {
  const t = trend.value
  if (!t || !t.points?.length) return {}
  const dates = t.points.map((p) => p.date)
  const series = []
  if (t.metricType === '血压') {
    const systolic = {
      name: '收缩压',
      type: 'line',
      smooth: true,
      symbolSize: 6,
      lineStyle: { width: 2 },
      data: t.points.map((p) => ({
        value: p.value,
        itemStyle: p.abnormalFlag === 1 ? { color: '#CE453F' } : undefined
      }))
    }
    if (t.threshold?.upper) {
      systolic.markLine = {
        silent: true,
        symbol: 'none',
        lineStyle: { type: 'dashed', color: '#CE453F' },
        label: { position: 'insideEndTop', formatter: `目标 ${t.threshold.upper}` },
        data: [{ yAxis: t.threshold.upper }]
      }
    }
    series.push(systolic)
    const diastolic = {
      name: '舒张压',
      type: 'line',
      smooth: true,
      symbolSize: 6,
      lineStyle: { width: 2 },
      data: t.points.map((p) => p.value2)
    }
    if (t.threshold?.upper2) {
      diastolic.markLine = {
        silent: true,
        symbol: 'none',
        lineStyle: { type: 'dashed', color: '#8A929E' },
        label: { position: 'insideEndTop', formatter: `目标 ${t.threshold.upper2}` },
        data: [{ yAxis: t.threshold.upper2 }]
      }
    }
    series.push(diastolic)
  } else {
    series.push({
      name: t.metricType,
      type: 'line',
      smooth: true,
      symbolSize: 6,
      data: t.points.map((p) => ({
        value: p.value,
        itemStyle: p.abnormalFlag === 1 ? { color: '#CE453F' } : undefined
      }))
    })
  }
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: series.map((s) => s.name), right: 10, top: 0 },
    grid: { left: 48, right: 24, top: 36, bottom: 30 },
    xAxis: { type: 'category', boundaryGap: false, data: dates },
    yAxis: { type: 'value', name: t.unit, scale: true },
    series
  }
})

const compareOption = computed(() => {
  const c = compare.value
  if (!c) return {}
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: 48, right: 24, top: 24, bottom: 30 },
    xAxis: { type: 'category', data: ['团队达标率', '辖区达标率'] },
    yAxis: { type: 'value', max: 100, axisLabel: { formatter: '{value}%' } },
    series: [
      {
        type: 'bar',
        barWidth: 42,
        label: { show: true, position: 'top', formatter: '{c}%' },
        data: [
          { value: c.teamRate, itemStyle: { color: '#1D6FB8' } },
          { value: c.districtRate, itemStyle: { color: '#8A929E' } }
        ]
      }
    ]
  }
})

onMounted(() => {
  loadDiseases()
  loadCompare()
})
</script>

<template>
  <div class="page-head">
    <div>
      <div class="crumb">首页 / 指标记录</div>
      <h1>指标记录</h1>
      <div class="sub">录入校验、异常标记、趋势查看与季度达标率对比，支持 AI 趋势解读与分层建议。</div>
      <span class="owner">唐鑫 · F2-01 ~ F2-05</span>
    </div>
    <div class="spacer" />
    <button class="btn" @click="runAi">AI 趋势解读</button>
    <button v-if="canEdit" class="btn btn-primary" @click="openEntry">录入指标</button>
  </div>

  <div class="card">
    <div class="filter">
      <div class="f">
        <label>患者</label>
        <PatientPicker v-model="patientId" @change="onPatientChange" />
      </div>
      <div class="f">
        <label>指标类型</label>
        <el-select v-model="metricType" style="width: 150px">
          <el-option v-for="t in metricOptions" :key="t" :label="t" :value="t" />
        </el-select>
      </div>
      <div class="f">
        <label>时间范围</label>
        <el-select v-model="months" style="width: 130px">
          <el-option label="近 6 个月" :value="6" />
          <el-option label="近 12 个月" :value="12" />
          <el-option label="近 24 个月" :value="24" />
        </el-select>
      </div>
      <div class="spacer" />
      <button class="btn" @click="refresh">查询</button>
    </div>
  </div>

  <template v-if="!patientId">
    <div class="card">
      <div class="empty">
        <div class="box">⌕</div>
        请先在筛选条选择患者，再查看指标趋势与记录
      </div>
    </div>
  </template>

  <template v-else>
    <div class="grid g4" v-if="trend">
      <div class="stat">
        <div class="label">测量次数</div>
        <div class="value">{{ trend.stat?.count ?? 0 }}<small>次</small></div>
        <div class="foot">近 {{ months }} 个月 {{ trend.metricType }}</div>
      </div>
      <div class="stat">
        <div class="label">平均值</div>
        <div class="value">
          {{ trend.stat?.avg ?? '—' }}<small v-if="trend.stat?.avg2">/{{ trend.stat.avg2 }}</small>
        </div>
        <div class="foot">单位：{{ trend.unit }}</div>
      </div>
      <div class="stat">
        <div class="label">达标率</div>
        <div class="value" :style="{ color: (trend.stat?.controlRate ?? 0) < 60 ? '#CE453F' : '#2E9E5B' }">
          {{ trend.stat?.controlRate ?? '—' }}<small>%</small>
        </div>
        <div class="foot">按统一阈值口径计算</div>
      </div>
      <div class="stat">
        <div class="label">平均测量间隔</div>
        <div class="value">{{ trend.stat?.avgIntervalDays ?? '—' }}<small>天</small></div>
        <div class="foot">间隔过长将提示补测</div>
      </div>
    </div>

    <div class="split">
      <div class="card" v-loading="loading">
        <div class="card-head">
          <h3>指标趋势</h3>
          <div class="spacer" />
          <span class="hint">红点为异常记录，虚线为目标值</span>
        </div>
        <div class="card-body">
          <ChartBox :option="trendOption" :loading="loading" :height="300" empty-text="暂无趋势数据" />
        </div>
        <div class="legend">
          <span><i style="background: #1D6FB8" /> 测量值</span>
          <span><i style="background: #CE453F" /> 异常 / 目标</span>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <h3>季度达标率对比</h3>
          <div class="spacer" />
          <el-select v-model="compareDiseaseId" style="width: 110px" size="small">
            <el-option v-for="d in diseases" :key="d.id" :label="d.diseaseName" :value="d.id" />
          </el-select>
        </div>
        <div class="card-body">
          <ChartBox :option="compareOption" :height="180" empty-text="暂无对比数据" />
        </div>
        <div class="table-wrap" v-if="focusList.length">
          <table class="table">
            <thead>
              <tr><th>重点患者</th><th>分层</th><th>达标率</th><th>测量</th></tr>
            </thead>
            <tbody>
              <tr v-for="f in focusList.slice(0, 5)" :key="f.patientId">
                <td>{{ f.patientName }}</td>
                <td><span class="tag" :class="f.riskLevel === '高危' || f.riskLevel === '极高危' ? 'tag-high' : 'tag-mid'">{{ f.riskLevel }}</span></td>
                <td class="num">{{ f.controlRate }}%</td>
                <td class="muted">{{ f.count }} 次</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="card-body" v-else>
          <div class="hint">本季度暂无达标率低于 60% 的重点患者</div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <h3>指标记录</h3>
        <div class="spacer" />
        <span class="hint">共 {{ total }} 条</span>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>测量日期</th><th>指标类型</th><th>数值</th><th>单位</th>
              <th>测量方式</th><th>状态</th><th>录入人</th><th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in records" :key="row.id">
              <td>{{ row.measureDate }}</td>
              <td>{{ row.metricType }}</td>
              <td class="num"><b>{{ displayValue(row) }}</b></td>
              <td class="muted">{{ row.unit }}</td>
              <td>{{ row.measureWay || '—' }}</td>
              <td>
                <span class="tag" :class="row.abnormalFlag === 1 ? 'tag-high' : 'tag-low'">
                  <span class="dot" />{{ row.abnormalFlag === 1 ? '异常' : '正常' }}
                </span>
              </td>
              <td class="muted">{{ row.recorderName || '—' }}</td>
              <td class="actions">
                <a v-if="canEdit" href="javascript:void(0)" @click="toggleAbnormal(row)">
                  {{ row.abnormalFlag === 1 ? '取消异常' : '标记异常' }}
                </a>
                <span v-else class="muted">—</span>
              </td>
            </tr>
            <tr v-if="!records.length">
              <td colspan="8"><div class="empty"><div class="box">∅</div>暂无指标记录</div></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="pager">
        <span>共 {{ total }} 条</span>
        <div class="spacer" />
        <el-pagination
          v-model:current-page="page"
          :page-size="size"
          :total="total"
          layout="prev, pager, next"
          small
          background
        />
      </div>
    </div>
  </template>

  <!-- 录入指标 -->
  <el-dialog v-model="dialogVisible" title="录入指标" width="520px" destroy-on-close>
    <el-form label-width="92px" label-position="left">
      <el-form-item label="患者">
        <el-input :model-value="patient ? `${patient.name}（${patient.patientNo}）` : ''" disabled />
      </el-form-item>
      <el-form-item label="指标类型">
        <el-select v-model="form.metricType" style="width: 100%">
          <el-option v-for="t in metricOptions" :key="t" :label="t" :value="t" />
        </el-select>
      </el-form-item>
      <el-form-item :label="isBp || form.metricType === '血压' ? '收缩压' : '指标值'" required>
        <el-input v-model.number="form.value" type="number" :placeholder="`请输入${form.metricType}数值`" />
      </el-form-item>
      <el-form-item v-if="form.metricType === '血压'" label="舒张压" required>
        <el-input v-model.number="form.value2" type="number" placeholder="请输入舒张压" />
      </el-form-item>
      <el-form-item label="单位">
        <el-input v-model="form.unit" />
      </el-form-item>
      <el-form-item label="测量日期" required>
        <el-date-picker v-model="form.measureDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
      </el-form-item>
      <el-form-item label="测量方式">
        <el-select v-model="form.measureWay" style="width: 100%">
          <el-option label="随访测量" value="随访测量" />
          <el-option label="门诊测量" value="门诊测量" />
          <el-option label="患者自报" value="患者自报" />
          <el-option label="台账导入" value="台账导入" />
        </el-select>
      </el-form-item>
    </el-form>
    <div class="callout warn">
      <span class="badge">校验</span>
      收缩压 60~300、舒张压 30~200，且舒张压须小于收缩压；超出控制目标时自动标记异常并生成预警待办。
    </div>
    <template #footer>
      <button class="btn" @click="dialogVisible = false">取消</button>
      <button class="btn btn-primary" :disabled="submitting" @click="submit">
        {{ submitting ? '提交中…' : '提交' }}
      </button>
    </template>
  </el-dialog>

  <!-- AI 趋势解读 -->
  <el-drawer v-model="aiVisible" title="AI 趋势解读与分层建议" size="480px">
    <div v-loading="aiLoading">
      <template v-if="aiResult">
        <div class="callout ai" style="margin-bottom: 12px">
          <span class="badge">智能生成</span>
          {{ aiResult.warning || '仅供参考，不构成诊断' }}
          <span v-if="aiResult.status === 'DEGRADED'" class="hint">（已降级为规则提示：{{ aiResult.degradedReason }}）</span>
        </div>
        <div style="white-space: pre-wrap; line-height: 1.8">{{ aiResult.content }}</div>

        <div class="card" style="margin-top: 16px" v-if="aiResult.suggestion">
          <div class="card-head"><h3>分层建议（医生确认后生效）</h3></div>
          <div class="card-body">
            <span class="tag" :class="['高危', '极高危'].includes(aiResult.suggestion.level) ? 'tag-high' : 'tag-mid'">
              {{ aiResult.suggestion.level }}
            </span>
            <p class="hint" style="margin: 8px 0 0">{{ aiResult.suggestion.reason }}</p>
          </div>
        </div>

        <div class="card" style="margin-top: 12px">
          <div class="card-head"><h3>依据清单</h3></div>
          <div class="card-body">
            <ul style="margin: 0; padding-left: 18px; color: var(--c-text-2); font-size: 12.5px">
              <li v-for="(b, i) in aiResult.basis || []" :key="i">{{ b.label }}</li>
            </ul>
          </div>
        </div>
        <div class="hint" style="margin-top: 12px">耗时 {{ aiResult.durationMs || 0 }} ms · 结果编号 {{ aiResult.recordId }}</div>
      </template>
      <div v-else-if="!aiLoading" class="empty"><div class="box">!</div>暂无解读结果，请稍后重试</div>
    </div>
  </el-drawer>
</template>

<style scoped>
.split {
  align-items: stretch;
}
</style>
