<script setup>
import { computed, ref, watch } from 'vue'
import { getPatientApi } from '@/api/patient'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  patientId: { type: [Number, String], default: null }
})
const emit = defineEmits(['update:modelValue'])

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
})

const loading = ref(false)
const detail = ref(null)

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

async function load(id) {
  if (!id) return
  loading.value = true
  detail.value = null
  try {
    detail.value = await getPatientApi(id)
  } catch (e) {
    detail.value = null
  } finally {
    loading.value = false
  }
}

watch(
  () => [visible.value, props.patientId],
  ([open, id]) => {
    if (open && id) load(id)
  },
  { immediate: true }
)
</script>

<template>
  <el-drawer v-model="visible" title="档案详情" size="520px">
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
        <el-descriptions-item label="慢病病种">{{ detail.diseaseNames || '未登记' }}</el-descriptions-item>
        <el-descriptions-item label="签约医生">{{ detail.doctorName || '—' }}</el-descriptions-item>
        <el-descriptions-item label="是否签约">{{ detail.signFlag === 1 ? '已签约' : '未签约' }}</el-descriptions-item>
        <el-descriptions-item label="建档时间">{{ detail.createdAt || '—' }}</el-descriptions-item>
      </el-descriptions>

      <div class="hint" style="margin-top: 12px">
        病种登记、调阅授权等操作将在 F1-02 / F1-05 中补充；此处为只读详情。
      </div>
    </div>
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
.hint {
  font-size: 12px;
  color: var(--c-text-3);
  line-height: 1.6;
}
</style>
