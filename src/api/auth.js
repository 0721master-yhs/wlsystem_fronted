import request from '@/utils/request'

/** 登录：{ username, password } -> { token, tokenType, expiresIn, user } */
export function loginApi(data) {
  return request.post('/auth/login', data)
}

/** 当前登录用户 */
export function getMeApi() {
  return request.get('/auth/me')
}

/** 退出登录 */
export function logoutApi() {
  return request.post('/auth/logout')
}
