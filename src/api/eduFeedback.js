import request from '@/utils/request'

/**
 * 健康教育阅读反馈（F7-04）接口。
 * 路径中的 recordId 均指推送记录主键（edu_push_record.id），
 * pushId 为推送批次号，仅作查询过滤条件。
 */

/** 患者端阅读回执：{ durationSec, receiver? }，首次回执写入首次阅读时间并置 READ */
export function readReceiptApi(recordId, data) {
  return request.post(`/edu/pushes/${recordId}/read-receipt`, data)
}

/** 收藏 */
export function favoriteApi(recordId) {
  return request.post(`/edu/pushes/${recordId}/favorite`)
}

/** 取消收藏 */
export function unfavoriteApi(recordId) {
  return request.delete(`/edu/pushes/${recordId}/favorite`)
}

/** 未读名单：固定口径 status='UNREAD'，{ patientId?, pushedBefore? } */
export function listUnreadApi(params) {
  return request.get('/edu/pushes/unread', { params })
}

/** 推送记录反馈列表（阅读状态列数据源）：{ pushId?, patientId?, pushedBefore? } */
export function listFeedbackApi(params) {
  return request.get('/edu/pushes/feedback', { params })
}

/** 收藏统计：{ pushId? } → { total, favorited, favoritedRate } */
export function favoriteStatsApi(params) {
  return request.get('/edu/pushes/favorite-stats', { params })
}
