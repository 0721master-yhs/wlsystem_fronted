<script setup>
import { computed, ref, watch } from 'vue'
import StatCard from '@/components/StatCard.vue'
import ChartBox from '@/components/ChartBox.vue'
import EmptyState from '@/components/EmptyState.vue'
import { message } from '@/utils/message'
import { materialEffectApi } from '@/api/edu'

/**
 * 宣教效果评估弹窗（F7-05）
 * 展示单篇资料「推送前后各 3 个月」达标率对比：统计卡 + ChartBox 柱状图，
 * 图注写明对比区间（TC-F7-05：输出前后达标率与差值，图注注明对比区间）。
 */
const props = defineProps({
  modelValue: { type: Boolean, default: false },
  material: { type: Object, default: null }
})
const emit = defineEmits(['update:modelValue'])

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
})

const loading = ref(false)
const effect = ref(null)
const errorText = ref('')

async function load() {
  if (!props.material?.id) return
  loading.value = true
  errorText.value = ''
  effect.value = null
  try {
    effect.value = await materialEffectApi(props.material.id)
  } catch (e) {
    // 无推送记录等业务错误：拦截器已 toast，这里展示空态兜底
    errorText.value = e?.message || '效果数据加载失败'
  } finally {
    loading.value = false
  }
}

watch(visible, (v) => {
  if (v) load()
})

const diffText = computed(() => {
  const e = effect.value
  if (!e || e.diff === null || e.diff === undefined) return '—'
  const d = Number(e.diff)
  return `${d > 0 ? '+' : ''}${d}`
})

const diffClass = computed(() => {
  const e = effect.value
  if (!e || e.diff === null || e.diff === undefined) return 'tag-plain'
  const d = Number(e.diff)
  return d > 0 ? 'tag-low' : d < 0 ? 'tag-high' : 'tag-plain'
})

// 图注：必须写明对比区间「推送前 X 月 ~ Y 月 vs 推送后 X 月 ~ Y 月」（各 3 个月）
const rangeNote = computed(() => {
  const e = effect.value
  if (!e) return ''
  return `对比区间：推送前 ${e.before.start} ~ ${e.before.end} vs 推送后 ${e.after.start} ~ ${e.after.end}（前后各 3 个月）`
})

const rateText = (rate) => (rate === null || rate === undefined ? '—' : rate)

const chartOption = computed(() => {
  const e = effect.value
  if (!e) return null
  return {
    tooltip: { trigger: 'axis', valueFormatter: (v) => (v === null || v === undefined ? '无数据' : `${v}%`) },
    grid: { left: 44, right: 16, top: 36, bottom: 28 },
    xAxis: { type: 'category', data: ['推送前', '推送后'] },
    yAxis: { type: 'value', max: 100, axisLabel: { formatter: '{value}%' } },
    series: [
      {
        name: '达标率',
        type: 'bar',
        barWidth: 72,
        data: [e.before.rate, e.after.rate],
        label: { show: true, position: 'top', formatter: (p) => (p.value === null || p.value === undefined ? '无数据' : `${p.value}%`) }
      }
    ]
  }
})

const isMock = computed(() => effect.value?.source === 'MOCK')
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="`宣教效果评估 · ${material?.title || ''}`"
    width="600px"
  >
    <div v-loading="loading" style="min-height: 220px">
      <template v-if="effect">
        <div class="grid g2">
          <StatCard label="推送前达标率" :value="rateText(effect.before.rate)" unit="%"
                    :foot="`${effect.before.start} ~ ${effect.before.end} · 样本 ${effect.before.sample ?? '—'} 条记录`" />
          <StatCard label="推送后达标率" :value="rateText(effect.after.rate)" unit="%"
                    :foot="`${effect.after.start} ~ ${effect.after.end} · 样本 ${effect.after.sample ?? '—'} 条记录`" />
        </div>

        <div class="diff-row">
          <span>达标率变化</span>
          <span class="tag" :class="diffClass"><span class="dot" />{{ diffText }} pt</span>
          <span class="hint">锚点：最早推送时间 {{ effect.pushedAt }}</span>
        </div>

        <ChartBox :option="chartOption" :height="240" />

        <p class="range-note">{{ rangeNote }}</p>

        <div v-if="isMock" class="callout warn" style="margin-top: 8px">
          <span class="badge">演示数据</span>
          指标接口尚未接入，达标率为静态演示值；区间与差值口径与真实接入后一致。
        </div>
      </template>

      <EmptyState v-else-if="!loading && errorText" type="no-data" :description="errorText" />
    </div>
  </el-dialog>
</template>

<style scoped>
.diff-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 4px 0 12px;
  color: var(--c-text-2);
  font-size: 13px;
}
.range-note {
  margin: 10px 2px 0;
  font-size: 12.5px;
  color: var(--c-text-2);
}
.range-note::before {
  content: "📈";
  margin-right: 6px;
}
</style>
