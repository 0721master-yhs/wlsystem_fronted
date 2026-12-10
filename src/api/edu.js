import request from '@/utils/request'

/** 分页查询资料：{ page, size, keyword, diseaseId, materialType, publishStatus } */
export function listMaterialsApi(params) {
  return request.get('/edu/materials', { params })
}

/** 资料库统计（顶部统计卡） */
export function materialSummaryApi() {
  return request.get('/edu/materials/summary')
}

/** 资料详情 */
export function getMaterialApi(id) {
  return request.get(`/edu/materials/${id}`)
}

/** 新建资料：{ title, diseaseId, materialType, readLevel, content } */
export function createMaterialApi(data) {
  return request.post('/edu/materials', data)
}

/** 编辑资料 */
export function updateMaterialApi(id, data) {
  return request.put(`/edu/materials/${id}`, data)
}

/** 提交审核：草稿 → 待审核 */
export function submitMaterialApi(id) {
  return request.post(`/edu/materials/${id}/submit`)
}

/** 审核发布：待审核 → 已发布（医生及以上） */
export function publishMaterialApi(id) {
  return request.post(`/edu/materials/${id}/publish`)
}

/** 删除资料（已发布不可删） */
export function deleteMaterialApi(id) {
  return request.delete(`/edu/materials/${id}`)
}

/** 推送接收人预览（F7-03）：按资料适用病种筛选在管患者，不落库 */
export function previewPushApi(materialId) {
  return request.get('/edu/push/recipients', { params: { materialId } })
}

/** 执行推送：{ materialId }；无接收人时返回空列表且不产生记录 */
export function pushMaterialApi(data) {
  return request.post('/edu/push', data)
}

/** 本月推送人次（统计卡） */
export function pushMonthCountApi() {
  return request.get('/edu/push/month-count')
}

// ===== F7-02 AI 宣教生成（追加区，契约 §1；mock 集中在 @/mock/f7-02） =====
import { USE_AI_MOCK, mockGenerateAi, mockApproveAi } from '@/mock/f7-02'

/** 生成个性化宣教：{ patientId, difficulty }，结果落草稿 status=DRAFT */
export function generateAiApi(data) {
  if (USE_AI_MOCK) return mockGenerateAi(data)
  return request.post('/edu/ai-generate', data)
}

/** 审核通过并推送，返回 { recordId, materialId } */
export function approveAiApi(aiGenId) {
  if (USE_AI_MOCK) return mockApproveAi(aiGenId)
  return request.put(`/edu/ai-generate/${aiGenId}/approve`)
}

/** 宣教效果评估（F7-05）：以最早推送时间为锚点，输出推送前后各 3 个月达标率与差值 */
export function materialEffectApi(materialId) {
  return request.get('/edu/effect', { params: { materialId } })
}
