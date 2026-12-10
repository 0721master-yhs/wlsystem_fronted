import request from '@/utils/request'

/** 随访规范列表（F3-01）：{ diseaseId, riskLevel } */
export function listSpecsApi(params) {
  return request.get('/followup/specs', { params })
}

/** 修改随访规范：{ freqDays, way, items, enabled } */
export function updateSpecApi(id, data) {
  return request.put(`/followup/specs/${id}`, data)
}

/** 生成年度计划（F3-02）：{ year, patientId } */
export function generatePlansApi(params) {
  return request.post('/followup/plans/generate', null, { params })
}

/** 随访计划列表：{ keyword, planYear, status, page, size } */
export function listPlansApi(params) {
  return request.get('/followup/plans', { params })
}

/** 失访识别（F3-05）：{ days, patientId } */
export function detectLostApi(params) {
  return request.post('/followup/lost/detect', null, { params })
}

/** 失访名单 */
export function listLostApi() {
  return request.get('/followup/lost')
}

/** 恢复随访 */
export function recoverLostApi(patientId) {
  return request.post(`/followup/lost/${patientId}/recover`)
}

/** 调整计划（F3-04）：{ nextDate, freqDays, way, reason } */
export function adjustPlanApi(planId, data) {
  return request.put(`/followup/plans/${planId}/adjust`, data)
}

/** 调整记录（F3-04） */
export function planChangesApi(planId) {
  return request.get(`/followup/plans/${planId}/changes`)
}

/** 随访计划建议（F3-03）：{ patientId, diseaseId } */
export function planSuggestionApi(params) {
  return request.get('/followup/plans/suggestion', { params })
}

/** 按到期计划生成随访任务：{ days } */
export function generateTasksApi(params) {
  return request.post('/followup/tasks/generate', null, { params })
}
