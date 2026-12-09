/**
 * F7-02 AI 宣教生成 mock（集中文件，契约 §3）
 *
 * 唐鑫的 AiAssistService 未就绪：后端 /edu/ai-generate 已用固定模板实现
 * （module/edu/service/AiGenerateMockTemplates.java），前端默认走真实接口。
 * USE_AI_MOCK 仅在后端接口不可用时临时置 true 联调页面；接口就绪后删除本开关。
 * 约定：mock 数据与模拟逻辑只允许放本文件，禁止散落到页面或 api 里。
 */

export const USE_AI_MOCK = false

/** 阅读难度选项（契约 §1.1：BASIC 基础 / ADVANCED 进阶） */
export const AI_DIFFICULTIES = [
  { value: 'BASIC', label: '基础' },
  { value: 'ADVANCED', label: '进阶' }
]

const DISCLAIMER = '——本文由智能生成，仅供参考，不能替代医生诊疗。'

/** 基础 / 进阶各一套 ≤300 字固定模板文案（含标注行，与后端模板口径一致） */
const TEMPLATES = {
  BASIC:
    '您好，{name}：高血压患者请注意：请每天早晚各测一次血压并记录，测量前静坐 5 分钟。' +
    '坚持按医嘱服药，不要自行增减药量或停药。' +
    '饮食上少盐少油，每天食盐不超过 5 克，多吃新鲜蔬菜水果，戒烟限酒。' +
    '适度运动，如散步、太极拳，每次 30 分钟左右。' +
    '如出现头晕、头痛、胸闷等不适，请及时联系家庭医生或到门诊就诊。' +
    DISCLAIMER,
  ADVANCED:
    '您好，{name}：高血压管理要点：一、监测：每日早晚固定时段测量血压并记录，取平均值评估趋势；' +
    '二、用药：严格按医嘱服用降压药，避免自行调整剂量或停药，漏服时不要双倍补服；' +
    '三、生活方式：每日食盐控制在 5 克以内，减少腌制食品，每周进行 150 分钟中等强度有氧运动；' +
    '四、随访：定期复查血脂、血糖与心电图。' +
    '若血压持续偏高或出现头晕、胸闷、视物模糊，请尽快就医。' +
    DISCLAIMER
}

/** 模拟生成：返回契约 §1.1 出参结构，status 固定 DRAFT */
export function mockGenerateAi({ patientId, difficulty, patientName = '患者' } = {}) {
  const content = (TEMPLATES[difficulty] || TEMPLATES.BASIC).replace('{name}', patientName)
  return Promise.resolve({
    aiGenId: Date.now(),
    patientId,
    difficulty,
    content,
    status: 'DRAFT'
  })
}

/** 模拟审核推送：契约 §1.2 出参结构 */
export function mockApproveAi(aiGenId) {
  return Promise.resolve({ recordId: Date.now(), materialId: null })
}
