import request from '@/utils/request'

/**
 * 服药依从性接口（F5-03 服药依从性记录）
 * 返回值已由 request.js 解包为后端 data
 */

/** 提交随访依从性记录（漏服次数/自行停药，规则计算等级并回写用药登记） */
export function createAdherence(data) {
  return request.post('/medication-adherences', data)
}

/** 依从性等级计算预览（输入随访情况，返回建议等级与依据） */
export function calcAdherence(params) {
  return request.get('/medication-adherences/calc', { params })
}

/** 依从性记录分页查询 */
export function pageAdherences(params) {
  return request.get('/medication-adherences', { params })
}

/** 依从性分析（F5-04：规则归纳原因并给出沟通建议，智能生成仅供参考） */
export function analyzeAdherence(patientId) {
  return request.get('/medication-adherences/analyze', { params: { patientId } })
}
