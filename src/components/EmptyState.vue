<script setup>
import { computed } from 'vue'

/**
 * EmptyState 统一空态
 * type：no-data 无数据 | no-perm 无权限 | no-search 搜索无结果
 * description 覆盖默认文案；默认插槽可放操作按钮（如"新建"）。
 */
const props = defineProps({
  type: { type: String, default: 'no-data' },
  description: { type: String, default: '' },
  size: { type: String, default: 'md' } // md | sm（图表/卡片内嵌时用 sm）
})

const PRESETS = {
  'no-data': { icon: '📭', text: '暂无数据' },
  'no-perm': { icon: '🔒', text: '暂无权限，请联系管理员开通' },
  'no-search': { icon: '🔍', text: '未找到匹配结果，请调整搜索或筛选条件' }
}

const info = computed(() => PRESETS[props.type] || PRESETS['no-data'])
const text = computed(() => props.description || info.value.text)
const pad = computed(() => (props.size === 'sm' ? '28px 12px' : '48px 16px'))
</script>

<template>
  <div class="empty" :style="{ padding: pad }">
    <div class="box">{{ info.icon }}</div>
    <div>{{ text }}</div>
    <div v-if="$slots.default" class="empty-slot"><slot /></div>
  </div>
</template>

<style scoped>
.empty-slot {
  margin-top: var(--sp-3);
  display: flex;
  justify-content: center;
  gap: var(--sp-2);
}
</style>
