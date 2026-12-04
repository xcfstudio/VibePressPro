import request from '@/utils/request'

// 认证
export const authApi = {
  login: (data: any) => request.post('/auth/login', data),
  totpLogin: (data: any) => request.post('/auth/login/totp', data),
  totpStatus: () => request.get('/auth/totp/status'),
  generateTotpSecret: () => request.post('/auth/totp/generate-secret'),
  logout: (data: any) => request.post('/auth/logout', data),
  me: () => request.get('/auth/me'),
  changePassword: (data: any) => request.put('/auth/password', data),
}

// 用户与角色
export const userApi = {
  list: (params: any) => request.get('/user', { params }),
  get: (id: number) => request.get(`/user/${id}`),
  updateSelf: (data: any) => request.put('/user', data),
  create: (data: any) => request.post('/user', data),
  adminUpdate: (id: number, data: any) => request.put(`/user/${id}`, data),
  resetPassword: (id: number, newPassword: string) => request.patch(`/user/${id}/password`, { newPassword }),
  remove: (id: number) => request.delete(`/user/${id}`),
  roles: () => request.get('/user/roles/list'),
  permissions: () => request.get('/user/permissions/list'),
  createRole: (data: any) => request.post('/user/role', data),
  updateRole: (id: number, data: any) => request.put(`/user/role/${id}`, data),
  removeRole: (id: number) => request.delete(`/user/role/${id}`),
}

// 文章
export const postApi = {
  list: (params: any) => request.get('/post', { params }),
  own: (params: any) => request.get('/post/own/list', { params }),
  get: (id: number | string) => request.get(`/post/${id}`),
  titles: (ids: number[]) => request.get('/post/titles', { params: { ids: ids.join(',') } }),
  create: (data: any) => request.post('/post', data),
  update: (id: number, data: any) => request.put(`/post/${id}`, data),
  remove: (id: number) => request.delete(`/post/${id}`),
  top: (id: number, isTop: boolean) => request.patch(`/post/${id}/top`, { isTop }),
  schedule: (id: number, publishedAt: string) => request.patch(`/post/${id}/schedule`, { publishedAt }),
  convert: (data: { html?: string; md?: string }) => request.post('/post/convert', data),
}

// AI
export const aiApi = {
  test: () => request.post('/ai/test'),
  summary: (data: { title?: string; contentHtml?: string }) => request.post('/ai/summary', data),
  seo: (data: { scene: 'title' | 'description'; title?: string; contentHtml?: string }) => request.post('/ai/seo', data),
  prompts: () => request.get('/ai/prompts'),
  updatePrompts: (prompts: Record<string, string>) => request.put('/ai/prompts', { prompts }),
  resetPrompts: () => request.post('/ai/prompts/reset'),
}

// 分类标签
export const taxonomyApi = {
  categories: () => request.get('/category'),
  createCategory: (data: any) => request.post('/category', data),
  updateCategory: (id: number, data: any) => request.put(`/category/${id}`, data),
  removeCategory: (id: number) => request.delete(`/category/${id}`),
  tags: () => request.get('/tag'),
  createTag: (data: any) => request.post('/tag', data),
  updateTag: (id: number, data: any) => request.put(`/tag/${id}`, data),
  removeTag: (id: number) => request.delete(`/tag/${id}`),
}

// 评论
export const commentApi = {
  adminList: (params: any) => request.get('/comment/admin/list', { params }),
  review: (id: number, status: string) => request.patch(`/comment/${id}/review`, { status }),
  batchReview: (ids: number[], status: string) => request.patch('/comment/batch/review', { ids, status }),
  remove: (id: number) => request.delete(`/comment/${id}`),
  aiLogs: (params: any) => request.get('/comment/ai-logs', { params }),
  clearLogs: () => request.delete('/comment/ai-logs'),
}

// 媒体
export const assetApi = {
  list: (params: any) => request.get('/asset', { params }),
  upload: (formData: FormData) => request.post('/asset/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  remove: (id: number) => request.delete(`/asset/${id}`),
}

// 配置
export const settingApi = {
  publicConfig: () => request.get('/setting/public'),
  all: () => request.get('/setting'),
  update: (settings: any[]) => request.put('/setting', { settings }),
}

// 统计
export const statApi = {
  site: () => request.get('/stat/site'),
  trend: (days: number) => request.get('/stat/site/trend', { params: { days } }),
  logs: (params: any) => request.get('/stat/log', { params }),
  clearLogs: () => request.delete('/stat/log'),
  exportLogs: (params?: any) => request.get('/stat/log/export', { params, responseType: 'blob', timeout: 120000 }),
}

// 友链/单页/通知/运维
export const miscApi = {
  links: () => request.get('/link'),
  saveLink: (data: any, id?: number) => id ? request.put(`/link/${id}`, data) : request.post('/link', data),
  removeLink: (id: number) => request.delete(`/link/${id}`),
  sortLinks: (orders: any[]) => request.put('/link/sort', { orders }),
  linkGroups: () => request.get('/link/groups'),
  saveLinkGroup: (data: any, id?: number) => id ? request.put(`/link/group/${id}`, data) : request.post('/link/group', data),
  removeLinkGroup: (id: number) => request.delete(`/link/group/${id}`),
  sortLinkGroups: (orders: any[]) => request.put('/link/groups/sort', { orders }),
  pages: () => request.get('/page/admin/list'),
  savePage: (data: any, id?: number) => id ? request.put(`/page/${id}`, data) : request.post('/page', data),
  removePage: (id: number) => request.delete(`/page/${id}`),
  notifications: (params: any) => request.get('/notification', { params }),
  markRead: (id: number) => request.patch(`/notification/${id}/read`),
  auditLogs: (params: any) => request.get('/admin/audit-log', { params }),
  sensitive: (params?: any) => request.get('/admin/sensitive', { params }),
  addSensitive: (word: string, level?: number) => request.post('/admin/sensitive', { word, level }),
  batchAddSensitive: (words: Array<{ word: string; level?: number }>) => request.post('/admin/sensitive/batch', { words }),
  removeSensitive: (id: number) => request.delete(`/admin/sensitive/${id}`),
}

// 轮播图
export const bannerApi = {
  list: () => request.get('/banner/admin/list'),
  save: (data: any, id?: number) => id ? request.put(`/banner/${id}`, data) : request.post('/banner', data),
  remove: (id: number) => request.delete(`/banner/${id}`),
  sort: (orders: Array<{ id: number; sort: number }>) => request.put('/banner/sort', { orders }),
}

// 精选推荐
export const featuredApi = {
  list: () => request.get('/featured'),
  adminList: () => request.get('/featured/admin'),
  add: (data: { postId: number; label?: string; note?: string }) => request.post('/featured/admin', data),
  update: (id: number, data: { label?: string; note?: string; sort?: number }) => request.patch(`/featured/admin/${id}`, data),
  remove: (id: number) => request.delete(`/featured/admin/${id}`),
  sort: (ids: number[]) => request.post('/featured/admin/sort', { ids }),
}

// 留言板
export const messageApi = {
  list: (params: any) => request.get('/message/admin/list', { params }),
  review: (id: number, status: string) => request.patch(`/message/${id}/review`, { status }),
  batchReview: (ids: number[], status: string) => request.patch(`/message/batch/review`, { ids, status }),
  remove: (id: number) => request.delete(`/message/${id}`),
  aiLogs: (params: any) => request.get('/message/ai-logs', { params }),
  clearLogs: () => request.delete('/message/ai-logs'),
}

// 缓存管理
export const cacheApi = {
  status: () => request.get('/cache/status'),
  overview: () => request.get('/cache/overview'),
  keys: (params: { filter?: string; cursor?: string; count?: number }) => request.get('/cache/keys', { params }),
  preview: (key: string) => request.get('/cache/keys/preview', { params: { key } }),
  remove: (key: string) => request.delete(`/cache/keys/${encodeURIComponent(key)}`),
  removeNamespace: (ns: string) => request.delete(`/cache/namespace/${encodeURIComponent(ns)}`),
  flush: () => request.delete('/cache/flush', { data: { confirm: true } }),
}