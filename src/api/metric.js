import request from '@/utils/request'

/** 指标分页（患者 / 类型 / 日期范围） */
export function pageMetricsApi(params) {
  return request.get('/metrics/page', { params })
}

/** 单指标趋势：points + stat + overlays + threshold */
export function trendApi(params) {
  return request.get('/metrics/trend', { params })
}

/** 季度达标率对比（团队 vs 辖区） */
export function compareApi(params) {
  return request.get('/metrics/compare', { params })
}

/** 录入指标 */
export function createMetricApi(data) {
  return request.post('/metrics', data)
}

/** 标记 / 取消异常 */
export function markAbnormalApi(id, data) {
  return request.post(`/metrics/${id}/abnormal`, data)
}

/** AI 趋势解读与分层建议 */
export function aiTrendApi(data) {
  return request.post('/ai/trend-explain', data)
}
