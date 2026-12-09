import request from '@/utils/request'

/** 趋势解读与分层建议 */
export function aiTrendApi(data) {
  return request.post('/ai/trend-explain', data)
}

/** 随访计划建议 */
export function aiPlanApi(data) {
  return request.post('/ai/plan-suggest', data)
}

/** 随访摘要草稿 */
export function aiSummaryApi(data) {
  return request.post('/ai/followup-summary', data)
}

/** 依从性分析 */
export function aiAdherenceApi(data) {
  return request.post('/ai/adherence-analysis', data)
}

/** 宣教草稿（不落库，仅返回内容） */
export function aiEducationApi(data) {
  return request.post('/ai/education-draft', data)
}
