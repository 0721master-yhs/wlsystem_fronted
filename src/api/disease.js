import request from '@/utils/request'

/**
 * 病种目录（F1-06 数据字典：病种）
 *
 * - `/api/meta/diseases` 是下拉框用的「启用的病种」（所有登录用户）；
 * - 这里 `/api/diseases` 是管理视图（含停用项与在用档案数），需要 disease:edit，
 *   当前给管理员与公卫（公卫负责建档与随访规范，最需要维护病种口径）。
 */

/** 病种列表：{ keyword, status } */
export function listDiseasesApi(params) {
  return request.get('/diseases', { params })
}

/** 新增病种：{ diseaseCode, diseaseName, manageType, followupFreq, levelRule } */
export function createDiseaseApi(data) {
  return request.post('/diseases', data)
}

/** 修改病种（编码不可改） */
export function updateDiseaseApi(id, data) {
  return request.put(`/diseases/${id}`, data)
}

/** 启用 / 停用：status = 启用 | 停用 */
export function changeDiseaseStatusApi(id, status) {
  return request.put(`/diseases/${id}/status`, null, { params: { status } })
}
