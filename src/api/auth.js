import request from '@/utils/request'
import { getToken } from '@/utils/auth'
import { USE_AUTH_MOCK, mockLogin, mockMe, mockLogout } from '@/mock'

/**
 * 登录 / 权限接口
 * USE_AUTH_MOCK = true 时走本地 mock（见 src/mock/index.js），
 * 蒋齐洋的后端接口就绪后把开关关掉即可，调用方代码不变。
 */

/** 登录：{ username, password } -> { token, tokenType, expiresIn, user } */
export function loginApi(data) {
  if (USE_AUTH_MOCK) return mockLogin(data)
  return request.post('/auth/login', data)
}

/** 当前登录用户 */
export function getMeApi() {
  if (USE_AUTH_MOCK) return mockMe(getToken())
  return request.get('/auth/me')
}

/** 退出登录 */
export function logoutApi() {
  if (USE_AUTH_MOCK) return mockLogout()
  return request.post('/auth/logout')
}
