import request from '@/utils/request'

/**
 * 用药提醒接口（F5-02 用药提醒设置）
 * 返回值已由 request.js 解包为后端 data
 */

/** 提醒设置分页查询 */
export function pageReminders(params) {
  return request.get('/medication-reminders', { params })
}

/** 新建提醒设置（提醒时间/方式/接收人） */
export function createReminder(data) {
  return request.post('/medication-reminders', data)
}

/** 提醒设置维护（时间/方式/接收人/启停） */
export function updateReminder(id, data) {
  return request.put(`/medication-reminders/${id}`, data)
}

/** 模拟发送提醒（生成当日未确认记录） */
export function sendReminder(id) {
  return request.post(`/medication-reminders/${id}/send`)
}

/** 发送/确认记录分页查询 */
export function pageReminderRecords(params) {
  return request.get('/medication-reminders/records', { params })
}

/** 确认收到提醒（患者/家属确认） */
export function confirmReminderRecord(id, data) {
  return request.post(`/medication-reminders/records/${id}/confirm`, data)
}

/** 提醒确认统计（今日概况 + 近 30 天确认率） */
export function reminderSummary() {
  return request.get('/medication-reminders/records/summary')
}

/** 漏服跟进名单（F5-05：最近 3 次提醒全部未确认的患者） */
export function followupList() {
  return request.get('/medication-reminders/followups')
}
