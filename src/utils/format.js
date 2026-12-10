/** 通用格式化与状态样式工具，供各业务页面复用 */

export function fmtDate(value) {
  if (!value) return '—'
  return String(value).slice(0, 10)
}

export function fmtDateTime(value) {
  if (!value) return '—'
  return String(value).replace('T', ' ').slice(0, 16)
}

export function riskTag(level) {
  if (level === '极高危' || level === '高危') return 'tag-high'
  if (level === '中危') return 'tag-mid'
  return 'tag-low'
}

export function riskOrder(level) {
  return { 极高危: 4, 高危: 3, 中危: 2, 低危: 1 }[level] || 0
}

export function metricText(row) {
  if (!row) return '—'
  const value = row.value ?? row.metricValue
  const value2 = row.value2 ?? row.metricValue2
  if (value === null || value === undefined) return '—'
  return value2 === null || value2 === undefined ? `${value}` : `${value}/${value2}`
}

export function complianceTag(level) {
  if (level === '规律') return 'tag-low'
  if (level === '间断') return 'tag-mid'
  return 'tag-high'
}

export function alertTag(level) {
  if (level === '紧急') return 'tag-critical'
  if (level === '较重') return 'tag-high'
  return 'tag-mid'
}

export function statusTag(status) {
  if (['已闭环', '已完成', '已发布', '已通过', '在管'].includes(status)) return 'tag-low'
  if (['处置中', '待复核', '草稿', '已退回'].includes(status)) return 'tag-mid'
  return 'tag-high'
}

export function boolText(value) {
  return value === 1 || value === true ? '是' : '否'
}
