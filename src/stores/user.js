import { defineStore } from 'pinia'
import { getMeApi, loginApi, logoutApi } from '@/api/auth'
import { clearToken, getToken, setToken } from '@/utils/auth'
import { hasPermission, ROLE_PERMS, ROLE_LABELS } from '@/mock'

/**
 * 用户数据入口统一适配（bug common 001 / 002 修复，只改此处不碰业务）：
 * - 001：后端 role_code 为大写（如 ADMIN），前端所有角色比较均用小写 → 统一 toLowerCase；
 * - 002：后端 /auth/me 的 UserVO 暂无 permissions 字段 → 按角色从 ROLE_PERMS 兜底，
 *   后端补齐 permissions 后自动优先后端返回，此处无需再改。
 */
function normalizeUser(raw) {
  if (!raw) return raw
  const role = String(raw.role || '').trim().toLowerCase()
  const permissions = Array.isArray(raw.permissions) && raw.permissions.length > 0
    ? raw.permissions
    : (ROLE_PERMS[role] || [])
  const roleName = raw.roleName || ROLE_LABELS[role] || role
  return { ...raw, role, roleName, permissions }
}

export const useUserStore = defineStore('user', {
  state: () => ({
    token: getToken(),
    user: null
  }),
  getters: {
    isLogin: (state) => Boolean(state.token),
    displayName: (state) => state.user?.name || '未登录',
    role: (state) => state.user?.role || '',
    roleName: (state) => state.user?.roleName || state.user?.role || '',
    permissions: (state) => state.user?.permissions || [],
    /** 用法：userStore.hasPerm('edu:push') / userStore.hasPerm(['a', 'b'])（满足其一即可） */
    hasPerm: (state) => (perm) => hasPermission(state.user?.permissions, perm)
  },
  actions: {
    async login(form) {
      const data = await loginApi(form)
      this.token = data.token
      this.user = normalizeUser(data.user)
      setToken(data.token)
      return data
    },
    async fetchMe() {
      if (!this.token) return null
      this.user = normalizeUser(await getMeApi())
      return this.user
    },
    async logout() {
      try {
        await logoutApi()
      } catch (e) {
        // 退出失败不阻塞前端清理
      }
      this.token = ''
      this.user = null
      clearToken()
    }
  }
})
