import request from '@/utils/request'

/** 用户列表（分页） */
export function listUsersApi(params) {
  return request.get('/users', { params })
}

/** 新建用户 */
export function createUserApi(data) {
  return request.post('/users', data)
}

/** 修改用户（姓名 / 角色 / 团队） */
export function updateUserApi(id, data) {
  return request.put(`/users/${id}`, data)
}

/** 启用 / 停用 */
export function changeUserStatusApi(id, status) {
  return request.put(`/users/${id}/status`, null, { params: { status } })
}

/** 重置密码（管理员直接设定新密码） */
export function resetUserPasswordApi(id, password) {
  return request.put(`/users/${id}/password`, { password })
}
