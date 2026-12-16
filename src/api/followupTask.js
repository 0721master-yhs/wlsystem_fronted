import request from '@/utils/request'

/**
 * 随访任务接口（F4-01 随访任务清单）
 * 返回值已由 request.js 解包为后端 data
 */

/** 任务清单：到期时间升序、风险等级降序，逾期带天数 */
export function pageTasks(params) {
  return request.get('/followup/tasks', { params })
}

/** 任务统计（待执行/今日到期/逾期/本月已完成）；mine=true 只统计本人 */
export function taskSummary(params) {
  return request.get('/followup/tasks/summary', { params })
}

/** 随访记录复核列表（F4-05：近 30 天记录 + 完整率 + 最新复核状态） */
export function recordReviewList() {
  return request.get('/followup/records/review-list')
}

/** 复核随访记录（通过/退回修改，退回须填意见） */
export function reviewRecord(recordId, data) {
  return request.post(`/followup/records/${recordId}/review`, data)
}

/** 为患者发起随访：生成今日待执行任务（若已有待执行任务则返回该任务） */
export function initiateFollowupApi(patientId) {
  return request.post('/followup/tasks/initiate', null, { params: { patientId } })
}
