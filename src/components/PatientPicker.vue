<script setup>
import { onMounted, ref } from 'vue'
import { listPatientsApi } from '@/api/patient'

/**
 * 患者选择器：一次加载前 100 名在管患者，前端按姓名/档案号过滤。
 * 指标记录与预警干预都以患者为入口，统一封装避免重复请求逻辑。
 */
const props = defineProps({
  modelValue: { type: [Number, String], default: null },
  placeholder: { type: String, default: '请选择患者' },
  width: { type: String, default: '220px' }
})
const emit = defineEmits(['update:modelValue', 'change'])

const list = ref([])
const loading = ref(false)

onMounted(async () => {
  loading.value = true
  try {
    const data = await listPatientsApi({ page: 1, size: 100, status: '在管' })
    list.value = data?.list || []
  } finally {
    loading.value = false
  }
})

function onChange(value) {
  emit('update:modelValue', value)
  emit('change', list.value.find((item) => item.id === value) || null)
}
</script>

<template>
  <el-select
    :model-value="modelValue"
    filterable
    clearable
    :loading="loading"
    :placeholder="placeholder"
    :style="{ width }"
    @update:model-value="onChange"
  >
    <el-option
      v-for="p in list"
      :key="p.id"
      :label="`${p.name}（${p.patientNo}）`"
      :value="p.id"
    >
      <span>{{ p.name }}</span>
      <span class="hint" style="float: right">{{ p.patientNo }}</span>
    </el-option>
  </el-select>
</template>
