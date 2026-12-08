import axios from 'axios'
import request from '@/utils/request'
import { getToken } from '@/utils/auth'

/**
 * 审计日志接口（F1-06）。
 *
 * 查询走统一的 request 实例；导出单独用 axios 取 blob——
 * 统一实例的响应拦截器按 { code, message, data } 解析，二进制流会被当成异常体。
 */

/** 操作日志：{ page, size, username, realName, module, action, success, from, to } */
export function listAuditLogsApi(params) {
  return request.get('/audit/logs', { params })
}

/** 档案调阅日志：{ page, size, patientId, userName, accessType, from, to } */
export function listAccessLogsApi(params) {
  return request.get('/audit/access-logs', { params })
}

export function exportAuditLogsApi(params) {
  return download('/audit/logs/export', params, 'audit-log')
}

export function exportAccessLogsApi(params) {
  return download('/audit/access-logs/export', params, 'access-log')
}

async function download(path, params, name) {
  const baseURL = import.meta.env.VITE_API_BASE_URL || '/api'
  const res = await axios.get(baseURL + path, {
    params,
    responseType: 'blob',
    timeout: 30000,
    headers: { Authorization: `Bearer ${getToken()}` }
  })
  // 后端出错时返回的是 JSON（被包在 blob 里），交给页面按"导出失败"处理
  const type = res.headers['content-type'] || ''
  if (!type.includes('csv')) {
    throw new Error('导出失败：后端返回的不是 CSV')
  }
  const blob = new Blob(['\uFEFF', res.data], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
