import * as echarts from 'echarts'

/**
 * 注册 ECharts 公共主题「med」
 * 所有颜色取自 src/styles/ui.css 的设计令牌（CSS 变量），不自造颜色。
 * ChartBox 内部会自动调用，业务代码一般无需直接使用。
 */
let registered = false

export function ensureChartTheme() {
  if (registered) return 'med'

  const css = getComputedStyle(document.documentElement)
  const v = (name, fallback) => (css.getPropertyValue(name) || '').trim() || fallback

  const palette = [
    v('--c-primary', '#1D6FB8'),
    v('--c-success', '#2E9E5B'),
    v('--c-warning', '#D08A24'),
    v('--c-danger', '#CE453F'),
    v('--c-info', '#3D7EBF'),
    '#3E8FD4',
    '#7A5AF8',
    '#2B8A8C'
  ]

  echarts.registerTheme('med', {
    color: palette,
    backgroundColor: 'transparent',
    textStyle: {
      fontFamily: v('--font', 'PingFang SC, Microsoft YaHei, sans-serif'),
      color: v('--c-text', '#1F2329')
    },
    title: { textStyle: { color: v('--c-text', '#1F2329'), fontSize: 14 } },
    legend: { textStyle: { color: v('--c-text-2', '#5B6371'), fontSize: 12 } },
    tooltip: {
      backgroundColor: '#fff',
      borderColor: v('--c-border', '#E3E8EF'),
      textStyle: { color: v('--c-text', '#1F2329'), fontSize: 12 },
      extraCssText: 'box-shadow: 0 8px 24px rgba(16,24,40,.12); border-radius: 8px;'
    },
    categoryAxis: {
      axisLine: { lineStyle: { color: v('--c-border', '#E3E8EF') } },
      axisTick: { lineStyle: { color: v('--c-border', '#E3E8EF') } },
      axisLabel: { color: v('--c-text-2', '#5B6371'), fontSize: 12 },
      splitLine: { lineStyle: { color: v('--c-border-2', '#EFF3F7') } }
    },
    valueAxis: {
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: v('--c-text-2', '#5B6371'), fontSize: 12 },
      splitLine: { lineStyle: { color: v('--c-border-2', '#EFF3F7') } }
    }
  })

  registered = true
  return 'med'
}
