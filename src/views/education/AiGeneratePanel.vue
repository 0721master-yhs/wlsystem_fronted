<script setup>
import { computed, onMounted, ref } from 'vue'
import { message } from '@/utils/message'
import EmptyState from '@/components/EmptyState.vue'
import { approveAiApi, generateAiApi } from '@/api/edu'
import { listPatientsApi } from '@/api/patient'
import { AI_DIFFICULTIES, USE_AI_MOCK } from '@/mock/f7-02'
import { useUserStore } from '@/stores/user'

/**
 * AI 宣教生成面板（F7-02，对照原型 education.html 右侧「生成个性化宣教」卡片）
 * - props.patient 传入患者对象时直接锁定；未传时内部提供患者选择
 * - 生成结果一律落草稿（status=DRAFT），「审核通过并推送」走契约 §1.2 真实推送
 * - 挂载集成由 EducationList 统一安排（另行派发），本组件为独立可复用面板
 */
const props = defineProps({
  patient: { type: Object, default: null }
})
const emit = defineEmits(['pushed'])

const userStore = useUserStore()

const patients = ref([])
const selectedPatientId = ref(null)
const difficulty = ref('BASIC')
const generating = ref(false)
const approving = ref(false)
const result = ref(null) // { aiGenId, patientId, difficulty, content, status }

const patientLabel = (p) => `${p.name}${p.riskLevel ? ' · ' + p.riskLevel : ''}`
const selectedPatient = computed(
  () => patients.value.find((p) => p.id === selectedPatientId.value) ||
        (props.patient ? patients.value.concat(props.patient).find((p) => p.id === props.patient.id) : null)
)

async function loadPatients() {
  try {
    const data = await listPatientsApi({ page: 1, size: 100 })
    patients.value = data.list || []
  } catch (e) {
    patients.value = []
  }
  if (props.patient?.id && !patients.value.some((p) => p.id === props.patient.id)) {
    patients.value = [props.patient, ...patients.value]
  }
  if (props.patient?.id) selectedPatientId.value = props.patient.id
}

async function generate() {
  if (!selectedPatientId.value) {
    message.warning('请先选择患者')
    return
  }
  generating.value = true
  try {
    result.value = await generateAiApi({
      patientId: selectedPatientId.value,
      difficulty: difficulty.value
    })
    message.success('已生成宣教草稿，审核通过后才会推送')
  } catch (e) {
    // 错误提示由 axios 拦截器统一处理
  } finally {
    generating.value = false
  }
}

async function approvePush() {
  if (!result.value || result.value.status !== 'DRAFT') return
  approving.value = true
  try {
    const data = await approveAiApi(result.value.aiGenId)
    message.success(`审核通过并已推送（推送记录 ${data.recordId}）`)
    emit('pushed', { ...data, aiGenId: result.value.aiGenId })
    result.value = null
  } catch (e) {
    // 错误提示由 axios 拦截器统一处理
  } finally {
    approving.value = false
  }
}

onMounted(loadPatients)
</script>

<template>
  <div class="card">
    <div class="card-head">
      <h3>生成个性化宣教</h3>
      <div class="spacer" />
      <span class="hint">F7-02</span>
    </div>
    <div class="card-body">
      <div class="field">
        <label>患者</label>
        <select v-model="selectedPatientId" class="select" :disabled="Boolean(props.patient?.id)">
          <option :value="null" disabled>请选择患者</option>
          <option v-for="p in patients" :key="p.id" :value="p.id">{{ patientLabel(p) }}</option>
        </select>
      </div>

      <div class="field">
        <label>阅读难度</label>
        <select v-model="difficulty" class="select">
          <option v-for="d in AI_DIFFICULTIES" :key="d.value" :value="d.value">{{ d.label }}</option>
        </select>
        <div class="hint">基础 / 进阶均生成 300 字内短文，末尾自动附加智能生成标注</div>
      </div>

      <div class="field">
        <label>生成结果（草稿）</label>
        <textarea
          v-if="result"
          class="textarea"
          :value="result.content"
          readonly
          style="min-height: 120px"
        />
        <EmptyState v-else type="no-data" size="sm" description="尚未生成，选择患者与难度后点击「生成」" />
        <div v-if="result" class="hint">草稿仅保存不推送；审核通过并推送后本结果将清空，可重新生成</div>
      </div>

      <div style="display: flex; gap: 8px">
        <button class="btn" :disabled="generating || !selectedPatientId" @click="generate">
          {{ result ? '重新生成' : '生成' }}
        </button>
        <button
          v-perm="'edu:push'"
          class="btn btn-primary"
          :disabled="approving || !result || result.status !== 'DRAFT'"
          @click="approvePush"
        >
          审核通过并推送
        </button>
      </div>
      <div v-if="USE_AI_MOCK" class="hint" style="margin-top: 6px">
        当前为前端 mock 文案（后端生成接口不可用），正式环境请置回 false
      </div>
    </div>
  </div>
</template>

<style scoped>
.field {
  margin-bottom: 12px;
}
.field label {
  display: block;
  color: var(--c-text-2);
  font-size: 13px;
  margin-bottom: 4px;
}
.field .select,
.field .textarea {
  width: 100%;
}
.hint {
  font-size: 12px;
  color: var(--c-text-3);
  line-height: 1.5;
  margin-top: 4px;
}
</style>
