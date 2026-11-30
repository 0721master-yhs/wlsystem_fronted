import request from '@/utils/request'

/** 后端健康检查，用于判断联调是否连通 */
export function healthApi() {
  return request.get('/health')
}
