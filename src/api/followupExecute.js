import request from '@/utils/request'

/**
 * 随访执行接口（F4-02 电话随访 / F4-03 门诊与上门随访）
 * 返回值已由 request.js 解包为后端 data（blob 除外）
 */

/** 随访执行详情（上次随访结论 + 本次需核实项 + 附件） */
export function taskDetail(id) {
  return request.get(`/followup/tasks/${id}/detail`)
}

/** 提交随访记录并完成任务 */
export function completeTask(id, data) {
  return request.post(`/followup/tasks/${id}/complete`, data)
}

/** 上传随访附件（≤5MB） */
export function uploadAttachment(id, file) {
  const form = new FormData()
  form.append('file', file)
  return request.post(`/followup/tasks/${id}/attachments`, form)
}

/** 话术提纲生成（F4-04：含上次结论回顾与本次核实项，可编辑） */
export function taskScript(id) {
  return request.get(`/followup/tasks/${id}/script`)
}

/** 摘要草稿生成（F4-04：智能生成仅供参考，不采纳不入档） */
export function summaryDraft(id, data) {
  return request.post(`/followup/tasks/${id}/summary-draft`, data)
}

/** 任务附件列表 */
export function listAttachments(id) {
  return request.get(`/followup/tasks/${id}/attachments`)
}

/** 下载随访附件（blob，调用方自行触发保存） */
export function downloadAttachment(attId, fileName) {
  return request.get(`/followup/attachments/${attId}/download`, { responseType: 'blob' }).then((blob) => {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName || 'attachment'
    a.click()
    URL.revokeObjectURL(url)
  })
}
