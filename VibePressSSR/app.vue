<template>
  <div class="site">
    <NuxtLoadingIndicator color="var(--primary)" :height="3" :throttle="200" :duration="2000" />
    <header class="site-header" :class="{ scrolled }">
      <div class="container header-inner">
        <NuxtLink to="/" class="brand">
          <img class="brand-mark" src="/favicon.svg" alt="logo" />
          <span class="brand-name">{{ setting?.['site.name'] || 'VibePress' }}</span>
        </NuxtLink>
        <nav class="nav" :class="{ open: menuOpen }">
          <NuxtLink to="/" class="nav-link" @click="menuOpen = false">首页</NuxtLink>
          <NuxtLink to="/archive" class="nav-link" @click="menuOpen = false">归档</NuxtLink>
          <template v-for="(m, i) in navMenu" :key="i">
            <NuxtLink v-if="!isExternalLink(m) && !m.openInNewTab" :to="m.url" class="nav-link" @click="menuOpen = false">{{ m.name }}</NuxtLink>
            <a v-else :href="m.url" class="nav-link" target="_blank" rel="noopener noreferrer" @click="menuOpen = false">{{ m.name }}</a>
          </template>
          <NuxtLink to="/search" class="nav-link nav-search-icon" @click="menuOpen = false" aria-label="搜索">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="search-icon">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <span class="search-text">搜索</span>
          </NuxtLink>
        </nav>
        <div class="header-right">
          <div v-if="!authHydrated" class="auth-placeholder" aria-hidden="true"></div>
          <template v-else>
            <AuthAvatar v-if="authUser" :user="authUser" class="auth-fade-in" @logout="onLogout" />
            <template v-else class="auth-fade-in">
              <NuxtLink to="/login" class="nav-link">登录</NuxtLink>
              <NuxtLink v-if="allowRegister" to="/register" class="btn btn-primary btn-sm">注册</NuxtLink>
            </template>
          </template>
          <button class="theme-toggle" :title="isDark ? '切换到浅色模式' : '切换到深色模式'" :aria-label="isDark ? '切换到浅色模式' : '切换到深色模式'" @click="toggle">
            <svg v-if="isDark" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>
            <svg v-else xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
          </button>
        </div>
        <button class="menu-toggle" :class="{ open: menuOpen }" @click="menuOpen = !menuOpen" aria-label="菜单">
          <span></span><span></span><span></span>
        </button>
      </div>
    </header>

    <main class="site-main">
      <NuxtPage />
    </main>

    <footer class="site-footer">
      <div class="container footer-inner">
        <div>
          <p class="footer-brand">{{ setting?.['site.name'] || 'VibePress' }}</p>
          <p class="footer-desc">{{ setting?.['site.description'] || '一个现代化的博客' }}</p>
        </div>
        <div class="footer-links">
          <div v-for="g in linkGroups" :key="g.id" class="footer-link-group">
            <h4 class="footer-link-group-title">{{ g.name }}</h4>
            <ul class="footer-link-list">
              <li v-for="l in g.links" :key="l.id">
                <a :href="l.url" target="_blank" rel="noopener noreferrer" class="footer-link">{{ l.name }}</a>
              </li>
            </ul>
          </div>
          <div v-if="ungroupedLinks.length" class="footer-link-group">
            <h4 class="footer-link-group-title">其他</h4>
            <ul class="footer-link-list">
              <li v-for="l in ungroupedLinks" :key="l.id">
                <a :href="l.url" target="_blank" rel="noopener noreferrer" class="footer-link">{{ l.name }}</a>
              </li>
            </ul>
          </div>
        </div>
        <p class="footer-copy">
          © {{ new Date().getFullYear() }} {{ setting?.['site.name'] || 'VibePress' }} · Powered by VibePress
          <template v-if="setting?.['site.icp']">
            <span class="footer-icp-line">
              <span class="footer-sep">·</span>
              备案信息：<a
                href="https://beian.miit.gov.cn/"
                target="_blank"
                rel="noopener noreferrer"
                class="footer-icp"
              >{{ setting['site.icp'] }}</a>
            </span>
          </template>
        </p>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
const api = usePublicApi()
const menuOpen = ref(false)
const scrolled = ref(false)

const { data: setting } = await useAsyncData('site-setting', () => api.get('/setting/public'))

const auth = useAuth()
const toast = useToast()
const authUser = computed(() => auth.user.value)
const authHydrated = computed(() => auth.isHydrated.value)
const allowRegister = computed(() => {
  const v = (setting.value as any)?.['user.allowRegister']
  return v !== false && v !== 'false' && v !== 0 && v !== '0'
})
async function onLogout() {
  await auth.logout()
  toast.success('已退出登录')
}
const themeDefault = computed<'light' | 'dark' | 'system'>(() => {
  const v = (setting.value as any)?.['site.themeDefault']
  return v === 'light' || v === 'dark' || v === 'system' ? v : 'system'
})
useHead({ htmlAttrs: { 'data-theme-default': themeDefault } })

const themeColor = computed(() => (setting.value as any)?.['site.themeColor'])
useThemeColor(themeColor)

const headExtra = computed(() => String((setting.value as any)?.['site.headExtra'] || ''))
useHeadExtra(headExtra.value)

const route = useRoute()
const origin = useSiteOrigin()
useSeoMeta({
  description: () => (setting.value as any)?.['site.description'] || '',
  ogSiteName: () => (setting.value as any)?.['site.name'] || 'VibePress',
  ogType: 'website',
  ogUrl: () => origin + route.path,
  twitterCard: 'summary_large_image',
})

const { isDark, toggle } = useTheme(themeDefault)

onMounted(() => {
  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement
    if (!target.closest('.site-header')) menuOpen.value = false
  })
  const onScroll = () => { scrolled.value = window.scrollY > 8 }
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
  onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))
})

const navMenu = computed<any[]>(() => {
  const v = (setting.value as any)?.['site.navMenu']
  return Array.isArray(v) ? v : []
})
function isExternalLink(m: any) {
  const url = String(m?.url || '')
  return /^https?:\/\//i.test(url) || url.startsWith('//')
}
const { data: links } = await useAsyncData('site-links', () => api.get<any>('/link'))
const linkGroups = computed(() => (links.value as any)?.groups || [])
const ungroupedLinks = computed(() => (links.value as any)?.ungrouped || [])
</script>