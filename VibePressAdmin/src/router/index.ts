import { createRouter, createWebHistory, RouteRecordRaw } from 'vue-router'
import { useUserStore } from '@/stores/user'

export interface MenuGroup {
  key: string
  title: string
  icon: string
  order: number
}

export const menuGroups: MenuGroup[] = [
  { key: 'overview', title: '概览', icon: 'DataBoard', order: 1 },
  { key: 'content', title: '内容管理', icon: 'Document', order: 2 },
  { key: 'interaction', title: '互动管理', icon: 'ChatDotRound', order: 3 },
  { key: 'operation', title: '运营与数据', icon: 'TrendCharts', order: 4 },
  { key: 'system', title: '系统设置', icon: 'Setting', order: 5 },
]

const routes: RouteRecordRaw[] = [
  { path: '/login', name: 'Login', component: () => import('@/views/login/index.vue'), meta: { public: true } },
  {
    path: '/',
    component: () => import('@/layout/index.vue'),
    redirect: '/dashboard',
    children: [
      { path: 'dashboard', name: 'Dashboard', component: () => import('@/views/dashboard/index.vue'), meta: { title: '概览', icon: 'DataBoard', group: 'overview' } },
      { path: 'post', name: 'PostList', component: () => import('@/views/post/index.vue'), meta: { title: '文章管理', icon: 'Document', group: 'content' } },
      { path: 'post/edit/:id?', name: 'PostEdit', component: () => import('@/views/post/edit.vue'), meta: { title: '编辑文章', hidden: true } },
      { path: 'category', name: 'Category', component: () => import('@/views/taxonomy/index.vue'), meta: { title: '分类标签', icon: 'Files', taxonomy: true, group: 'content' } },
      { path: 'comment', name: 'Comment', component: () => import('@/views/comment/index.vue'), meta: { title: '评论审核', icon: 'ChatDotRound', permission: 'comment.review', group: 'interaction' } },
      { path: 'media', name: 'Media', component: () => import('@/views/media/index.vue'), meta: { title: '媒体资源', icon: 'Picture', group: 'content' } },
      { path: 'user', name: 'User', component: () => import('@/views/user/index.vue'), meta: { title: '用户与角色', icon: 'User', permission: 'user.manage', group: 'system' } },
      { path: 'setting', name: 'Setting', component: () => import('@/views/setting/index.vue'), meta: { title: '站点配置', icon: 'Setting', permission: 'setting.write', group: 'system' } },
      { path: 'statistic', name: 'Statistic', component: () => import('@/views/statistic/index.vue'), meta: { title: '数据统计', icon: 'TrendCharts', permission: 'stat.read', group: 'operation' } },
      { path: 'content', name: 'Content', component: () => import('@/views/content/index.vue'), meta: { title: '友链与单页', icon: 'Link', group: 'content' } },
      { path: 'banner', name: 'Banner', component: () => import('@/views/banner/index.vue'), meta: { title: '轮播图管理', icon: 'PictureFilled', permission: 'banner.write', group: 'operation' } },
      { path: 'featured', name: 'Featured', component: () => import('@/views/featured/index.vue'), meta: { title: '精选推荐', icon: 'Star', permission: 'featured.write', group: 'operation' } },
      { path: 'message', name: 'Message', component: () => import('@/views/message/index.vue'), meta: { title: '留言管理', icon: 'ChatLineRound', permission: 'message.review', group: 'interaction' } },
      { path: 'audit', name: 'Audit', component: () => import('@/views/audit/index.vue'), meta: { title: '运维与审计', icon: 'Tools', permission: 'admin.tools', group: 'system' } },
      { path: 'cache', name: 'Cache', component: () => import('@/views/cache/index.vue'), meta: { title: '缓存管理', icon: 'Coin', permission: 'cache.manage', group: 'system' } },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach((to, from, next) => {
  const userStore = useUserStore()
  if (to.meta.public) {
    if (userStore.isLogin && to.path === '/login') return next('/')
    return next()
  }
  if (!userStore.isLogin) return next({ path: '/login', query: { redirect: to.fullPath } })
  const requiredPermission = to.meta.permission as string | undefined
  if (requiredPermission && !userStore.hasPermission(requiredPermission)) {
    return next({ path: '/dashboard' })
  }
  next()
})

export default router