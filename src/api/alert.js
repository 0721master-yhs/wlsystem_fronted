import request from '@/utils/request'

/** 预警分页（等级 / 处置状态） */
export function pageAlertsApi(params) {
  return request.get('/alerts', { params })
}

/** 预警详情 */
export function alertDetailApi(id) {
  return request.get(`/alerts/${id}`)
}

/** 闭环统计（数量、闭环率、平均响应、按等级/类型） */
export function alertStatisticsApi(params) {
  return request.get('/alerts/statistics', { params })
}

/** 预警规则列表 */
export function listAlertRulesApi(params) {
  return request.get('/alerts/rules', { params })
}

/** 修改预警规则阈值 */
export function updateAlertRuleApi(id, data) {
  return request.put(`/alerts/rules/${id}`, data)
}

/** 处置预警 */
export function handleAlertApi(id, data) {
  return request.put(`/alerts/${id}/handle`, data)
}

/** 分派处置人与时限 */
export function dispatchAlertApi(id, data) {
  return request.put(`/alerts/${id}/dispatch`, data)
}
