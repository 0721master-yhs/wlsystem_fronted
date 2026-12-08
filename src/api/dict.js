import request from '@/utils/request'

/**
 * 数据字典（F1-06）
 * - 读接口对所有登录用户开放，前端用它渲染各类下拉框；
 * - /dicts/admin/** 是管理视图，需要 dict:view / dict:edit（当前仅管理员）。
 */

/** 全部启用字典，按类型分组：{ risk_level: [{dictCode, dictLabel, ...}], ... } */
export function getDictMapApi() {
  return request.get('/dicts')
}

/** 单个类型的启用项，如 'risk_level' */
export function getDictTypeApi(type) {
  return request.get(`/dicts/${type}`)
}

/** 类型列表（含条目数），管理页标签用 */
export function listDictTypesApi() {
  return request.get('/dicts/admin/types')
}

/** 字典项列表（含停用项）：{ type, keyword, status } */
export function listDictItemsApi(params) {
  return request.get('/dicts/admin/items', { params })
}

/** 新增字典项：{ dictType, dictCode, dictLabel, sortNo, status, remark } */
export function createDictItemApi(data) {
  return request.post('/dicts/admin/items', data)
}

/** 修改字典项（类型与取值不可改） */
export function updateDictItemApi(id, data) {
  return request.put(`/dicts/admin/items/${id}`, data)
}

/** 启用 / 停用：status = 0 停用、1 启用 */
export function changeDictStatusApi(id, status) {
  return request.put(`/dicts/admin/items/${id}/status`, null, { params: { status } })
}
