import request from '@/utils/request'

/** 分页查询患者档案：{ page, size, keyword, riskLevel, status, doctorId } */
export function listPatientsApi(params) {
  return request.get('/patients', { params })
}

/** 档案详情（后端会做调阅校验并写调阅记录） */
export function getPatientApi(id) {
  return request.get(`/patients/${id}`)
}

/** 新建档案：{ name, gender, birthday, address, doctorId, riskLevel, signFlag, diseaseIds } */
export function createPatientApi(data) {
  return request.post('/patients', data)
}

/** 患者已登记病种（F1-02） */
export function listPatientDiseasesApi(id) {
  return request.get(`/patients/${id}/diseases`)
}

/** 登记病种：{ diseaseId, confirmedAt, complication }，返回登记后的完整列表 */
export function addPatientDiseaseApi(id, data) {
  return request.post(`/patients/${id}/diseases`, data)
}

/** 取消病种登记，返回剩余列表 */
export function removePatientDiseaseApi(id, diseaseId) {
  return request.delete(`/patients/${id}/diseases/${diseaseId}`)
}

/** 风险分层建议（F1-03），不修改数据 */
export function getRiskSuggestionApi(id) {
  return request.get(`/patients/${id}/risk-suggestion`)
}

/** 确认 / 调整分层：{ riskLevel, reason }，返回变更记录 */
export function confirmRiskLevelApi(id, data) {
  return request.post(`/patients/${id}/risk-level`, data)
}

/** 分层变更历史 */
export function getRiskLogsApi(id) {
  return request.get(`/patients/${id}/risk-logs`)
}

/** 家属列表（F1-04） */
export function listFamiliesApi(id) {
  return request.get(`/patients/${id}/families`)
}

/** 新增家属：{ name, relation, phone, isCaregiver, authorized, remark } */
export function addFamilyApi(id, data) {
  return request.post(`/patients/${id}/families`, data)
}

/** 修改家属授权 / 联系方式 */
export function updateFamilyApi(id, familyId, data) {
  return request.put(`/patients/${id}/families/${familyId}`, data)
}

/** 删除家属 */
export function removeFamilyApi(id, familyId) {
  return request.delete(`/patients/${id}/families/${familyId}`)
}

/** 调阅权限检查（F1-05） */
export function accessCheckApi(id) {
  return request.get(`/patients/${id}/access-check`)
}

/** 申请跨团队调阅授权：{ purpose, hours } */
export function grantAccessApi(id, data) {
  return request.post(`/patients/${id}/access-grants`, data)
}

/** 授权记录 */
export function listGrantsApi(id) {
  return request.get(`/patients/${id}/access-grants`)
}

/** 调阅记录 */
export function listAccessLogsApi(id) {
  return request.get(`/patients/${id}/access-logs`)
}
