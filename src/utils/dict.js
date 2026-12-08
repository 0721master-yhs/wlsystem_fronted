import { getDictMapApi } from '@/api/dict'

/**
 * 前端字典缓存（F1-06）
 *
 * 用法：
 *   import { loadDicts, dictOptions, dictLabel } from '@/utils/dict'
 *   await loadDicts()                       // 页面进入时拉一次
 *   dictOptions('risk_level')               // [{ value: '高危', label: '高危' }]
 *   dictLabel('alert_level', '紧急', '—')    // '紧急'
 *
 * 说明：
 * - 一次请求拿全部启用项，之后各页面共用内存缓存；切换字典管理页后调用
 *   reloadDicts() 让新配置立即生效。
 * - 接口失败时返回空数组，调用方用 `dictOptions(...).length ? ... : 兜底常量`
 *   的方式降级，不能因为字典不可用就让建档、随访这些主流程打不开。
 */

const cache = new Map()
let pending = null

/** 拉取并覆盖缓存（并发调用共用同一个请求） */
export function loadDicts() {
  if (pending) return pending
  pending = getDictMapApi()
    .then((data) => {
      cache.clear()
      Object.entries(data || {}).forEach(([type, items]) => {
        cache.set(type, Array.isArray(items) ? items : [])
      })
      return cache
    })
    .catch((e) => {
      // 字典不可用时保持空缓存，由调用方走兜底常量
      return cache
    })
    .finally(() => {
      pending = null
    })
  return pending
}

/** 缓存里是否已经有数据（避免每个页面都请求一次） */
export function dictsLoaded() {
  return cache.size > 0
}

/** 强制刷新（字典管理页保存后调用，让新配置立刻生效） */
export function reloadDicts() {
  pending = null
  cache.clear()
  return loadDicts()
}

/** 某类型的启用项原始数组 */
export function getDict(type) {
  return cache.get(type) || []
}

/** 下拉框选项：[{ value: dictCode, label: dictLabel }] */
export function dictOptions(type) {
  return getDict(type).map((item) => ({ value: item.dictCode, label: item.dictLabel }))
}

/** 取显示名：找不到时回退到 fallback，再回退到原值 */
export function dictLabel(type, code, fallback = '') {
  if (!code) return fallback
  const hit = getDict(type).find((item) => item.dictCode === code)
  return hit ? hit.dictLabel : fallback || code
}
