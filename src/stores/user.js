import { defineStore } from 'pinia'
import { getMeApi, loginApi, logoutApi } from '@/api/auth'
import { clearToken, getToken, setToken } from '@/utils/auth'
import { hasPermission } from '@/mock'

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
      this.user = data.user
      setToken(data.token)
      return data
    },
    async fetchMe() {
      if (!this.token) return null
      this.user = await getMeApi()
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
