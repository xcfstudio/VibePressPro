import { defineStore } from 'pinia'
import rawHttp from '@/utils/rawHttp'

interface UserInfo {
  id: number
  username: string
  nickname: string
  avatar: any
  roles: string[]
  permissions: string[]
}

export const useUserStore = defineStore('user', {
  state: () => ({
    token: localStorage.getItem('vp_token') || '',
    refreshToken: localStorage.getItem('vp_refresh_token') || '',
    userInfo: null as UserInfo | null,
  }),
  getters: {
    isLogin: (s) => !!s.token,
    permissions: (s) => s.userInfo?.permissions || [],
    canAccessAdmin: (s) => (s.userInfo?.permissions?.length || 0) > 0,
  },
  actions: {
    async login(account: string, password: string) {
      const res: any = await rawHttp.post('/auth/login', { account, password })
      const data = res.data.data
      this.setTokens(data.accessToken, data.refreshToken)
      this.userInfo = data.user
      return data
    },
    async totpLogin(code: string) {
      const res: any = await rawHttp.post('/auth/login/totp', { code })
      const data = res.data.data
      this.setTokens(data.accessToken, data.refreshToken)
      this.userInfo = data.user
      return data
    },
    setTokens(token: string, refreshToken: string) {
      this.token = token
      this.refreshToken = refreshToken
      localStorage.setItem('vp_token', token)
      localStorage.setItem('vp_refresh_token', refreshToken)
    },
    async refresh(): Promise<string> {
      const res: any = await rawHttp.post('/auth/refresh', { refreshToken: this.refreshToken })
      const data = res.data.data
      this.setTokens(data.accessToken, data.refreshToken)
      this.userInfo = data.user
      return data.accessToken
    },
    async fetchUserInfo() {
      const res: any = await rawHttp.get('/auth/me', {
        headers: { Authorization: `Bearer ${this.token}` },
      })
      this.userInfo = res.data.data
      return this.userInfo
    },
    logout() {
      this.token = ''
      this.refreshToken = ''
      this.userInfo = null
      localStorage.removeItem('vp_token')
      localStorage.removeItem('vp_refresh_token')
      if (window.location.pathname !== '/login') window.location.href = '/login'
    },
    hasPermission(perm: string): boolean {
      return this.permissions.includes('*') || this.permissions.includes(perm)
    },
  },
})