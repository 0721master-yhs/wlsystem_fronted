<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as echarts from 'echarts'
import { ensureChartTheme } from '@/components/charts/theme'
import EmptyState from '@/components/EmptyState.vue'

/**
 * ChartBox 图表容器：统一初始化主题、loading、空态、自适应 resize
 *
 * 用法：
 *   <ChartBox :option="lineOption" :loading="loading" :height="300" empty-text="暂无趋势数据" />
 * option 为标准 ECharts option；series 数据为空时自动展示空态。
 */
const props = defineProps({
  option: { type: Object, default: null },
  loading: { type: Boolean, default: false },
  height: { type: [Number, String], default: 320 },
  emptyText: { type: String, default: '' }
})

const el = ref(null)
let chart = null
let ro = null

const isEmpty = computed(() => {
  if (!props.option) return true
  const series = props.option.series
  if (!Array.isArray(series) || series.length === 0) return true
  return series.every((s) => !s.data || (Array.isArray(s.data) && s.data.length === 0))
})

const boxHeight = computed(() =>
  typeof props.height === 'number' ? `${props.height}px` : props.height
)

function render() {
  if (!chart || isEmpty.value) return
  chart.setOption(props.option, true)
}

onMounted(() => {
  ensureChartTheme()
  chart = echarts.init(el.value, 'med')
  render()
  ro = new ResizeObserver(() => chart && chart.resize())
  ro.observe(el.value)
})

watch(() => props.option, render, { deep: true })

onBeforeUnmount(() => {
  if (ro) ro.disconnect()
  if (chart) chart.dispose()
  chart = null
  ro = null
})
</script>

<template>
  <div v-loading="loading" class="chart-box" :style="{ height: boxHeight }">
    <EmptyState v-if="isEmpty && !loading" type="no-data" :description="emptyText" size="sm" />
    <div v-show="!isEmpty || loading" ref="el" class="chart-canvas" />
  </div>
</template>

<style scoped>
.chart-box {
  width: 100%;
  position: relative;
}
.chart-canvas {
  width: 100%;
  height: 100%;
}
</style>
