import axios from 'axios'
import { ElMessage } from 'element-plus'
import { clearToken, getToken } from '@/utils/auth'

/**
 * 统一请求实例
 * - 自动带 Bearer token
 * - 后端返回 { code, message, data }，code === 0 时直接把 data 交给业务
 * - 40100 未登录：清除 token 并回登录页
 */
const service = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15000
})

function goLogin() {
  clearToken()
  if (!location.pathname.startsWith('/login')) {
    const redirect = encodeURIComponent(location.pathname + location.search)
    location.assign(`/login?redirect=${redirect}`)
  }
}

service.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

service.interceptors.response.use(
  (response) => {
    const body = response.data
    if (body && typeof body.code === 'number') {
      if (body.code === 0) return body.data
      if (body.code === 40100) {
        ElMessage.error('登录已过期，请重新登录')
        goLogin()
      } else {
        ElMessage.error(body.message || '请求失败')
      }
      return Promise.reject(new Error(body.message || '请求失败'))
    }
    return body
  },
  (error) => {
    const status = error.response?.status
    const message = error.response?.data?.message
    if (status === 401) {
      ElMessage.error('登录已过期，请重新登录')
      goLogin()
    } else if (status === 403) {
      // 403 同时用于「角色无权限」和「跨团队需授权」，优先展示后端给的具体原因
      ElMessage.error(message || '无权限访问该资源')
    } else if (status === 404) {
      ElMessage.error('接口不存在，请检查后端是否启动')
    } else if (message) {
      ElMessage.error(message)
    } else {
      ElMessage.error('网络异常，请确认后端服务已启动（默认 http://localhost:8080）')
    }
    return Promise.reject(error)
  }
)

export default service
