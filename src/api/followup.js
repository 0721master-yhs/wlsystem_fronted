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
