import { useUserStore } from '@/stores/user'

/**
 * v-perm 权限指令
 *
 * 用法（元素级）：
 *   <button v-perm="'edu:push'">推送</button>
 *   <button v-perm="['edu:audit', 'alert:handle']">操作</button>  // 满足其一即显示
 *
 * 行为：当前用户无对应权限时，直接把元素从 DOM 中移除。
 * 权限数据来源：stores/user（数据由 src/mock/index.js 提供，后端接口就绪后无需改动）。
 */
function check(el, binding) {
  const required = binding.value
  if (!required) return
  const userStore = useUserStore()
  if (!userStore.hasPerm(required) && el.parentNode) {
    el.parentNode.removeChild(el)
  }
}

export default {
  mounted: check
}
