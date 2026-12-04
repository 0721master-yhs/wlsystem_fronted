import request from '@/utils/request'

/**
 * 用药管理接口（F5-01 用药登记）
 * 返回值已由 request.js 解包为后端 data
 */

/** 用药记录分页查询 */
export function pageMedications(params) {
  return request.get('/medications', { params })
}

/** 用药登记 */
export function createMedication(data) {
  return request.post('/medications', data)
}

/** 用药登记信息维护（剂量/频次/结束日期/依从性） */
export function updateMedication(id, data) {
  return request.put(`/medications/${id}`, data)
}

/** 在管患者下拉选项 */
export function patientOptions(keyword) {
  return request.get('/medications/patient-options', { params: { keyword } })
}
