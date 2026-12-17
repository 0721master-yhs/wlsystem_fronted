const TOKEN_KEY = 'med_token'

/**
 * token 存放策略：sessionStorage（按标签页隔离）。
 *
 * 这样同一浏览器、同一地址打开多个标签页时，每个标签页可以各自登录不同角色，
 * 互不覆盖（此前用 localStorage 是全窗口共享，后登录的会把前一个顶掉）。
 * 刷新当前标签页登录态保留；关闭标签页或新开标签页需要重新登录。
 * 字号等偏好仍放 localStorage（med_font），不受影响。
 */
export function getToken() {
  return sessionStorage.getItem(TOKEN_KEY) || ''
}

export function setToken(token) {
  sessionStorage.setItem(TOKEN_KEY, token)
}

export function clearToken() {
  sessionStorage.removeItem(TOKEN_KEY)
}
