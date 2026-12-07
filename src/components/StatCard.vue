<script setup>
/**
 * StatCard 统计卡（对应原型 ui.css 的 .stat）
 * <StatCard label="在管患者" :value="128" unit="人" foot="较上月 +6" trend="+6%" />
 */
defineProps({
  label: { type: String, required: true },
  value: { type: [String, Number], default: '—' },
  unit: { type: String, default: '' },
  foot: { type: String, default: '' },
  trend: { type: String, default: '' } // 可选趋势文案，如 "+12%"，绿色高亮
})
</script>

<template>
  <div class="stat">
    <div class="label">{{ label }}</div>
    <div class="value">{{ value }}<small v-if="unit">{{ unit }}</small></div>
    <div v-if="foot || trend" class="foot">
      <span v-if="trend" class="trend">{{ trend }}</span>{{ foot }}
    </div>
  </div>
</template>
