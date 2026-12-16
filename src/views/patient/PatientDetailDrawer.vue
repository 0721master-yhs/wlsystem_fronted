<script setup>
import { computed, ref, watch } from 'vue'
import { dictOptions, loadDicts } from '@/utils/dict'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  addPatientDiseaseApi,
  confirmRiskLevelApi,
  getPatientApi,
  getRiskLogsApi,
  getRiskSuggestionApi,
  listPatientDiseasesApi,
  removePatientDiseaseApi
} from '@/api/patient'
import { listDiseasesApi } from '@/api/meta'
import PatientFamilySection from './PatientFamilySection.vue'
import PatientAccessSection from './PatientAccessSection.vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  patientId: { type: [Number, String], default: null }
})
const emit = defineEmits(['update:modelValue', 'changed'])

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
})

const loading = ref(false)
const detail = ref(null)
const diseaseList = ref([])

// 风险分层（F1-03）
const suggestion = ref(null)
const suggestionLoading = ref(false)
const riskLogs = ref([])
const adjustVisible = ref(false)
const adjusting = ref(false)
const adjustFormRef = ref()
const adjustForm = ref({ riskLevel: '', reason: '' })
const adjustRules = {
  riskLevel: [{ required: true, message: '请选择分层', trigger: 'change' }]
}
const FALLBACK_LEVELS = ['低危', '中危', '高危', '极高危']
const levelOptions = ref([...FALLBACK_LEVELS])
loadDicts().then(() => {
  const opts = dictOptions('risk_level').map((o) => o.value)
  if (opts.length) levelOptions.value = opts
})

// 登记病种弹窗
const addVisible = ref(false)
const adding = ref(false)
const diseaseOptions = ref([])
const addFormRef = ref()
const addForm = ref({ diseaseId: null, confirmedAt: '', complication: '' })
const addRules = {
  diseaseId: [{ required: true, message: '请选择病种', trigger: 'change' }]
}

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

async function loadDetail(id) {
  loading.value = true
  detail.value = null
  diseaseList.value = []
  suggestion.value = null
  riskLogs.value = []
  try {
    const [d, ds] = await Promise.all([getPatientApi(id), listPatientDiseasesApi(id)])
    detail.value = d
    diseaseList.value = ds || []
    loadSuggestion(id)
    loadLogs(id)
  } catch (e) {
    detail.value = null
  } finally {
    loading.value = false
  }
}

async function loadSuggestion(id) {
  suggestionLoading.value = true
  try {
    suggestion.value = await getRiskSuggestionApi(id)
  } catch (e) {
    suggestion.value = null
  } finally {
    suggestionLoading.value = false
  }
}

async function loadLogs(id) {
  try {
    riskLogs.value = (await getRiskLogsApi(id)) || []
  } catch (e) {
    riskLogs.value = []
  }
}

async function adoptSuggestion() {
  if (!suggestion.value) return
  adjusting.value = true
  try {
    await confirmRiskLevelApi(props.patientId, { riskLevel: suggestion.value.suggestedLevel })
    ElMessage.success(`已采纳建议：${suggestion.value.currentLevel} → ${suggestion.value.suggestedLevel}`)
    await reloadAll()
  } catch (e) {
    // 拦截器已提示
  } finally {
    adjusting.value = false
  }
}

function openAdjust() {
  adjustForm.value = {
    riskLevel: detail.value?.riskLevel || '',
    reason: ''
  }
  adjustVisible.value = true
  adjustFormRef.value?.clearValidate?.()
}

async function submitAdjust() {
  if (!adjustFormRef.value) return
  await adjustFormRef.value.validate(async (valid) => {
    if (!valid) return
    adjusting.value = true
    try {
      await confirmRiskLevelApi(props.patientId, {
        riskLevel: adjustForm.value.riskLevel,
        reason: adjustForm.value.reason || null
      })
      ElMessage.success('分层已更新')
      adjustVisible.value = false
      await reloadAll()
    } catch (e) {
      // “与当前分层一致”“需填写调整原因”等提示由拦截器统一弹出
    } finally {
      adjusting.value = false
    }
  })
}

async function reloadAll() {
  await loadDetail(props.patientId)
  emit('changed')
}

async function loadDiseaseOptions() {
  try {
    diseaseOptions.value = (await listDiseasesApi()) || []
  } catch (e) {
    diseaseOptions.value = []
  }
}

function openAdd() {
  addForm.value = { diseaseId: null, confirmedAt: '', complication: '' }
  addVisible.value = true
  loadDiseaseOptions()
  addFormRef.value?.clearValidate?.()
}

async function submitAdd() {
  if (!addFormRef.value) return
  await addFormRef.value.validate(async (valid) => {
    if (!valid) return
    adding.value = true
    try {
      diseaseList.value = await addPatientDiseaseApi(props.patientId, {
        diseaseId: addForm.value.diseaseId,
        confirmedAt: addForm.value.confirmedAt || null,
        complication: addForm.value.complication || null
      })
      ElMessage.success('病种登记成功')
      addVisible.value = false
      await reloadAll()
    } catch (e) {
      // 拦截器已提示
    } finally {
      adding.value = false
    }
  })
}

async function removeDisease(row) {
  try {
    await ElMessageBox.confirm(
      `确定取消「${row.diseaseName}」的登记吗？该患者的随访计划可能需要相应调整。`,
      '取消病种登记',
      { type: 'warning', confirmButtonText: '确定取消', cancelButtonText: '再想想' }
    )
  } catch (e) {
    return
  }
  try {
    diseaseList.value = await removePatientDiseaseApi(props.patientId, row.diseaseId)
    ElMessage.success('已取消登记')
    await reloadAll()
  } catch (e) {
    // 拦截器已提示
  }
}

watch(
  () => [visible.value, props.patientId],
  ([open, id]) => {
    if (open && id) loadDetail(id)
  },
  { immediate: true }
)
</script>

<template>
  <el-drawer v-model="visible" title="档案详情" size="580px">
    <div v-if="loading" class="hint" style="padding: 24px; text-align: center">加载中…</div>

    <div v-else-if="!detail" class="hint" style="padding: 24px; text-align: center">未找到档案</div>

    <div v-else>
      <div class="detail-head">
        <div class="avatar-lg">{{ detail.name.slice(0, 1) }}</div>
        <div>
          <div class="name-line">
            <b class="name">{{ detail.name }}</b>
            <span class="tag" :class="riskClass(detail.riskLevel)"><span class="dot" />{{ detail.riskLevel }}</span>
            <span class="tag" :class="statusClass(detail.status)"><span class="dot" />{{ detail.status }}</span>
          </div>
          <div class="hint">{{ detail.gender }} · {{ detail.age ?? '—' }} 岁 · {{ detail.patientNo }}</div>
        </div>
      </div>

      <el-descriptions :column="1" border size="small">
        <el-descriptions-item label="出生日期">{{ detail.birthday || '—' }}</el-descriptions-item>
        <el-descriptions-item label="居住地址">{{ detail.address || '—' }}</el-descriptions-item>
        <el-descriptions-item label="签约医生">{{ detail.doctorName || '—' }}</el-descriptions-item>
        <el-descriptions-item label="是否签约">{{ detail.signFlag === 1 ? '已签约' : '未签约' }}</el-descriptions-item>
        <el-descriptions-item label="建档时间">{{ detail.createdAt || '—' }}</el-descriptions-item>
      </el-descriptions>

      <!-- F1-03 风险分层 -->
      <div class="section-head">
        <h4>风险分层 <span class="hint">（F1-03 系统建议 · 医生确认）</span></h4>
        <button class="btn btn-sm" @click="openAdjust">调整分层</button>
      </div>

      <div v-if="suggestionLoading" class="hint">评分中…</div>

      <div v-else-if="suggestion" class="suggest-box">
        <div class="suggest-line">
          <span>当前 <b>{{ suggestion.currentLevel }}</b></span>
          <span class="arrow">→</span>
          <span>系统建议 <b :class="{ changed: !suggestion.sameAsCurrent }">{{ suggestion.suggestedLevel }}</b></span>
          <span class="score">{{ suggestion.totalScore }} 分</span>
        </div>

        <table class="mini-table">
          <thead>
            <tr><th>维度</th><th>得分</th><th>依据</th></tr>
          </thead>
          <tbody>
            <tr v-for="f in suggestion.factors" :key="f.name">
              <td>{{ f.name }}</td>
              <td class="num">{{ f.score }} / {{ f.weight }}</td>
              <td class="hint">{{ f.detail }}</td>
            </tr>
          </tbody>
        </table>

        <div v-if="suggestion.missingData && suggestion.missingData.length" class="warn-line">
          数据不全：{{ suggestion.missingData.join('、') }}，相关维度按 0 分计，建议补录后重新评估。
        </div>

        <div class="suggest-actions">
          <button
            v-if="!suggestion.sameAsCurrent"
            class="btn btn-sm btn-primary"
            :disabled="adjusting"
            @click="adoptSuggestion"
          >
            采纳建议（→ {{ suggestion.suggestedLevel }}）
          </button>
          <span v-else class="hint">系统建议与当前分层一致</span>
        </div>
      </div>

      <div v-if="riskLogs.length" class="log-line">
        <span class="hint">最近变更：</span>
        <span v-for="log in riskLogs.slice(0, 2)" :key="log.id" class="hint" style="margin-right: 10px">
          {{ log.fromLevel }}→{{ log.toLevel }}（{{ log.createdAt }}，{{ log.operator }}）
        </span>
      </div>

      <PatientFamilySection :patient-id="props.patientId" @changed="reloadAll" />

      <PatientAccessSection :patient-id="props.patientId" />

      <!-- F1-02 病种 -->
      <div class="section-head">
        <h4>慢病病种 <span class="hint">（F1-02 登记）</span></h4>
        <button class="btn btn-sm btn-primary" @click="openAdd">＋ 登记病种</button>
      </div>

      <div v-if="diseaseList.length === 0" class="empty-block">
        尚未登记病种。慢病病种是随访计划与预警规则的基础，建议先登记。
      </div>

      <table v-else class="table">
        <thead>
          <tr>
            <th>病种</th>
            <th>确诊日期</th>
            <th>并发症</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in diseaseList" :key="row.diseaseId">
            <td><b>{{ row.diseaseName }}</b> <span class="hint">{{ row.diseaseCode }}</span></td>
            <td class="num">{{ row.confirmedAt || '—' }}</td>
            <td>{{ row.complication || '—' }}</td>
            <td class="actions">
              <a href="javascript:void(0)" @click="removeDisease(row)">取消登记</a>
            </td>
          </tr>
        </tbody>
      </table>

      <div class="hint" style="margin-top: 12px">
        调阅授权（F1-05）将在后续功能中补充。
      </div>
    </div>

    <!-- 调整分层弹窗 -->
    <el-dialog v-model="adjustVisible" title="调整风险分层" width="440px" :close-on-click-modal="false">
      <el-form ref="adjustFormRef" :model="adjustForm" :rules="adjustRules" label-width="80px">
        <el-form-item label="分层" prop="riskLevel">
          <el-select v-model="adjustForm.riskLevel" style="width: 100%">
            <el-option v-for="l in levelOptions" :key="l" :label="l" :value="l" />
          </el-select>
        </el-form-item>
        <el-form-item label="调整原因">
          <el-input
            v-model="adjustForm.reason"
            type="textarea"
            :rows="2"
            maxlength="200"
            show-word-limit
            placeholder="与系统建议不一致时必填，如：合并多种并发症，人工上调"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="adjustVisible = false">取消</el-button>
        <el-button type="primary" :loading="adjusting" @click="submitAdjust">保存</el-button>
      </template>
    </el-dialog>

    <!-- 登记病种弹窗 -->
    <el-dialog v-model="addVisible" title="登记慢病病种" width="460px" :close-on-click-modal="false">
      <el-form ref="addFormRef" :model="addForm" :rules="addRules" label-width="88px">
        <el-form-item label="病种" prop="diseaseId">
          <el-select v-model="addForm.diseaseId" placeholder="请选择病种" style="width: 100%">
            <el-option v-for="d in diseaseOptions" :key="d.id" :label="d.diseaseName" :value="d.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="确诊日期">
          <el-date-picker
            v-model="addForm.confirmedAt"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="可不填"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="并发症">
          <el-input
            v-model="addForm.complication"
            type="textarea"
            :rows="2"
            maxlength="128"
            show-word-limit
            placeholder="如：糖尿病肾病（Ⅰ 期），可不填"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="addVisible = false">取消</el-button>
        <el-button type="primary" :loading="adding" @click="submitAdd">保存</el-button>
      </template>
    </el-dialog>
  </el-drawer>
</template>

<style scoped>
.detail-head {
  display: flex;
  gap: 12px;
  align-items: center;
  margin-bottom: 16px;
}
.avatar-lg {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  background: var(--c-primary-50);
  color: var(--c-primary);
  display: grid;
  place-items: center;
  font-size: 18px;
  font-weight: 600;
}
.name-line {
  display: flex;
  align-items: center;
  gap: 8px;
}
.name {
  font-size: 16px;
}
.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 18px 0 8px;
}
.section-head h4 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}
.suggest-box {
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  padding: 12px;
  background: #fafcff;
}
.suggest-line {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  margin-bottom: 8px;
}
.suggest-line .arrow {
  color: var(--c-text-3);
}
.suggest-line .score {
  margin-left: auto;
  color: var(--c-text-2);
  font-weight: 600;
}
.suggest-line b.changed {
  color: var(--c-primary);
}
.mini-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
}
.mini-table th,
.mini-table td {
  border-bottom: 1px solid var(--c-border-2);
  padding: 5px 6px;
  text-align: left;
}
.mini-table th {
  color: var(--c-text-3);
  font-weight: 500;
}
.warn-line {
  margin-top: 8px;
  font-size: 12px;
  color: #8a5a11;
  background: var(--c-warning-50);
  border: 1px solid #f3ddb6;
  border-radius: var(--r-sm);
  padding: 6px 8px;
}
.suggest-actions {
  margin-top: 10px;
  display: flex;
  align-items: center;
  gap: 8px;
}
.log-line {
  margin-top: 8px;
}
.empty-block {
  border: 1px dashed var(--c-border);
  border-radius: var(--r-md);
  padding: 18px;
  text-align: center;
  color: var(--c-text-3);
  font-size: 12.5px;
  line-height: 1.7;
  background: var(--c-bg);
}
.hint {
  font-size: 12px;
  color: var(--c-text-3);
  line-height: 1.6;
}
</style>
