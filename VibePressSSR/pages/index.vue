<template>
  <HeroSection
    :title="setting?.['site.name'] || 'VibePress'"
    :description="setting?.['site.description'] || '记录思考，分享技术，探索未知。'"
    :stats="publicStat"
  />

  <div class="container section">
    <FeaturedPost v-if="featured" :post="featured" class="reveal" />

    <div v-if="banners.length" class="ad-zone reveal">
      <span class="ad-zone-label">AD · 广告</span>
      <HeroCarousel :banners="banners" :interval="bannerInterval" />
    </div>

    <FeaturedStrip />

    <div class="home-layout" id="posts">
      <main class="home-main">
        <div class="list-head reveal">
          <h2 class="list-head-title">{{ sort === 'hot' ? '热门文章' : '最新文章' }}</h2>
          <div class="sort-tabs">
            <button class="sort-tab" :class="{ active: sort === 'latest' }" @click="setSort('latest')">最新</button>
            <button class="sort-tab" :class="{ active: sort === 'hot' }" @click="setSort('hot')">热门</button>
          </div>
        </div>

        <div v-if="posts.length" class="post-grid">
          <NuxtLink v-for="post in posts" :key="post.id" :to="`/post/${post.slug}`" class="post-card reveal">
            <div class="post-card-badges">
              <span v-if="post.isTop" class="post-card-badge top">置顶</span>
              <span v-else-if="post.views >= 1000" class="post-card-badge hot">热门</span>
            </div>
            <img
              v-if="post.cover?.url"
              :src="coverUrl(post.cover)"
              :alt="post.title"
              class="post-card-cover"
              loading="lazy"
              decoding="async"
            />
            <div v-else class="post-card-cover placeholder-cover"></div>
            <div class="post-card-body">
              <h2 class="post-card-title">{{ post.title }}</h2>
              <p class="post-card-summary">{{ post.summary }}</p>
              <div class="post-card-meta">
                <span>{{ formatDate(post.publishedAt) }}</span>
                <span class="dot"></span>
                <span>{{ post.views }} 阅读</span>
                <template v-if="post.category">
                  <span class="dot"></span>
                  <span>{{ post.category.name }}</span>
                </template>
              </div>
              <div v-if="post.tags?.length" class="post-card-tags">
                <span v-for="t in post.tags.slice(0, 3)" :key="t.id" class="tag">{{ t.name }}</span>
              </div>
            </div>
          </NuxtLink>
        </div>

        <div v-else class="empty-tip">
          <div class="empty-icon">📝</div>
          <p>暂无文章</p>
        </div>

        <div class="pagination" v-if="total > pageSize">
          <NuxtLink v-if="page > 1" :to="{ query: { ...route.query, page: page - 1 } }" class="page-btn">← 上一页</NuxtLink>
          <span class="page-info">{{ page }} / {{ Math.ceil(total / pageSize) }}</span>
          <NuxtLink v-if="page < Math.ceil(total / pageSize)" :to="{ query: { ...route.query, page: page + 1 } }" class="page-btn">下一页 →</NuxtLink>
        </div>
      </main>

      <HomeSidebar
        :hot-posts="hotPosts"
        :tags="tags"
        :categories="categories"
        :recent-comments="recentComments"
        :author="author"
      />
    </div>
  </div>

  <MessageBoard v-if="messageBoardEnabled" />
</template>

<script setup lang="ts">
const route = useRoute()
const api = usePublicApi()
const page = computed(() => Number(route.query.page) || 1)
const sort = computed<'latest' | 'hot'>(() => (route.query.sort as any) === 'hot' ? 'hot' : 'latest')
const pageSize = 12

async function safeGet<T = any>(path: string, query?: Record<string, any>): Promise<T | null> {
  try { return await api.get<T>(path, query) } catch { return null }
}

const { data: setting } = await useAsyncData('home-setting', () => safeGet('/setting/public'))
const { data: publicStat } = await useAsyncData('home-public-stat', () => safeGet('/stat/site/public'))
const { data: result } = await useAsyncData('home-posts', () => safeGet('/post', { page: page.value, pageSize, sort: sort.value }), { watch: [page, sort] })
const { data: bannersData } = await useAsyncData('home-banners', () => safeGet('/banner'))

// 精选大卡：置顶优先，无置顶则取最新一篇；与主列表去重避免重复展示
const { data: featuredData } = await useAsyncData('home-featured', async () => {
  try {
    const top = await api.get('/post', { sort: 'top', pageSize: 1, page: 1 })
    if (top?.list?.length) return top.list[0]
    const latest = await api.get('/post', { pageSize: 1, page: 1 })
    return latest?.list?.[0] || null
  } catch { return null }
})
const featured = computed(() => featuredData.value || null)
const featuredId = computed(() => featured.value?.id)

const { data: hotData } = await useAsyncData('home-hot', () => safeGet('/post', { sort: 'hot', pageSize: 5, page: 1 }))
const { data: tagsData } = await useAsyncData('home-tags', () => safeGet('/tag'))
// 与 app.vue 同 key，复用 SSR 缓存，不重复请求
const { data: categoriesData } = await useAsyncData('site-categories', () => safeGet('/category'))
const { data: recentCommentsData } = await useAsyncData('home-recent-comments', () => safeGet('/comment/recent', { limit: 5 }))

// 侧栏作者卡片：优先站点配置，无配置时取 setting 中 site.name 兜底
const author = computed(() => {
  const s: any = setting.value || {}
  const name = s['site.authorName'] || s['site.name'] || 'VibePress'
  const avatar = s['site.authorAvatar'] || ''
  const bio = s['site.authorBio'] || s['site.description'] || ''
  const social = Array.isArray(s['site.authorSocial']) ? s['site.authorSocial'] : []
  return { name, avatar, bio, social }
})

const posts = computed(() => (result.value?.list || []).filter((p: any) => p.id !== featuredId.value))
const total = computed(() => result.value?.total || 0)
const banners = computed(() => bannersData.value || [])
const hotPosts = computed(() => hotData.value?.list || [])
const tags = computed(() => tagsData.value || [])
const categories = computed(() => categoriesData.value || [])
const recentComments = computed(() => recentCommentsData.value || [])

// 留言板显隐：仅当后台显式关闭（message.enabled === false）时隐藏，缺省/true 均显示，向后兼容
const messageBoardEnabled = computed(() => (setting.value as any)?.['message.enabled'] !== false)

// 轮播图自动切换间隔：取后台配置，缺省或非法值回退 5000ms，与历史写死值一致
const bannerInterval = computed(() => {
  const v = Number((setting.value as any)?.['banner.interval'])
  return v > 0 ? v : 5000
})

useSeoMeta({
  title: () => setting.value?.['site.name'] || '首页',
  description: () => setting.value?.['site.description'] || 'VibePress 博客首页',
})
useCanonical()

function setSort(s: 'latest' | 'hot') {
  if (sort.value === s) return
  navigateTo({ query: { ...route.query, sort: s, page: 1 } })
}

// cover.thumbnails 是 { sm?: boolean; md?: boolean; lg?: boolean }，仅标记对应尺寸缩略图是否存在，
// 真正的取图地址需在 cover.url 后拼接 ?size=<size>；兼容历史上可能存为字符串 URL 的情况。
function coverUrl(cover: any, size: 'sm' | 'md' | 'lg' = 'md') {
  if (!cover?.url) return ''
  const t = cover.thumbnails?.[size]
  if (typeof t === 'string' && t) return t
  if (t) return `${cover.url}?size=${size}`
  return cover.url
}

function formatDate(v: string) { return v ? new Date(v).toLocaleDateString('zh-CN') : '' }

// 滚动入场：观察所有 .reveal，进入视口加 .in
let io: IntersectionObserver | null = null
function observeReveals() {
  if (!process.client) return
  if (!io) {
    io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('in')
          io!.unobserve(e.target)
        }
      }
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' })
  }
  document.querySelectorAll('.reveal:not(.in)').forEach((el) => io!.observe(el))
}
onMounted(() => {
  observeReveals()
  watch(() => posts.value, () => nextTick(observeReveals), { deep: false })
  api.post('/stat/page/view', { path: route.path }).catch(() => { /* 静默，统计失败不影响页面 */ })
})
</script>

<style scoped>
.pagination { display: flex; justify-content: center; align-items: center; gap: 20px; margin-top: 48px; }
.page-btn {
  padding: 10px 22px;
  border: 1px solid var(--border);
  border-radius: 10px;
  font-size: 14px;
  font-weight: 500;
  transition: all .2s;
  text-decoration: none;
  color: var(--text);
}
.page-btn:hover { border-color: var(--primary); color: var(--primary); background: var(--primary-soft); }
.page-info { color: var(--text-light); font-size: 14px; }
.empty-tip {
  text-align: center;
  color: var(--text-light);
  padding: 80px 0;
}
.empty-icon { font-size: 48px; margin-bottom: 16px; }

@media (max-width: 768px) {
  .pagination { gap: 12px; margin-top: 32px; }
  .page-btn { padding: 8px 16px; }
}
</style>