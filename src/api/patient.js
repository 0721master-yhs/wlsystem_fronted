import request from '@/utils/request'

/** 分页查询患者档案：{ page, size, keyword, riskLevel, status, doctorId } */
export function listPatientsApi(params) {
  return request.get('/patients', { params })
}

/** 档案详情 */
export function getPatientApi(id) {
  return request.get(`/patients/${id}`)
}

/** 新建档案：{ name, gender, birthday, address, doctorId, riskLevel, signFlag, diseaseIds } */
export function createPatientApi(data) {
  return request.post('/patients', data)
}
