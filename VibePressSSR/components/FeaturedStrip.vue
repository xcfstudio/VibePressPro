<script setup lang="ts">
const api = usePublicApi()
const { data: featured } = await useAsyncData('featured-list', () => api.get<any[]>('/featured'))

const items = computed(() => {
  const list = (featured.value as any) || []
  return Array.isArray(list) ? list : []
})

// cover.thumbnails 仅标记各尺寸是否存在（boolean），实际取图需拼接 ?size=md；兼容历史字符串 URL。
function coverUrl(p: any) {
  const c = p?.cover
  if (!c?.url) return ''
  const t = c.thumbnails?.md
  if (typeof t === 'string' && t) return t
  if (t) return `${c.url}?size=md`
  return c.url
}
function firstChar(s: string) {
  const v = (s || '?').trim()
  return (Array.from(v)[0] || '?').toUpperCase()
}
function fmtDate(d: string) {
  if (!d) return ''
  const dt = new Date(d)
  if (isNaN(dt.getTime())) return ''
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}
</script>

<template>
  <section v-if="items.length" class="section-block reveal">
    <div class="container">
      <div class="section-head">
        <div class="section-head-main">
          <p class="section-eyebrow">EDITOR'S PICKS</p>
          <h2 class="section-title">编辑推荐</h2>
          <p class="section-sub">用心挑选，每一篇都值得细读</p>
        </div>
        <NuxtLink to="/archive" class="btn btn-outline" style="padding:8px 16px;font-size:13px;">查看全部 →</NuxtLink>
      </div>
      <div class="featured-strip">
        <NuxtLink v-for="(item, idx) in items" :key="item.id" :to="`/post/${item.post?.slug}`" class="fs-card">
          <div class="fs-cover">
            <img v-if="coverUrl(item.post)" :src="coverUrl(item.post)" :alt="item.post?.title" loading="lazy" />
            <div v-else class="fs-cover-ph">{{ firstChar(item.post?.title) }}</div>
            <span v-if="item.label" class="fs-label">{{ item.label }}</span>
            <span v-else class="fs-label">精选 #{{ idx + 1 }}</span>
          </div>
          <div class="fs-body">
            <h3 class="fs-title">{{ item.post?.title }}</h3>
            <p v-if="item.note" class="fs-note">{{ item.note }}</p>
            <p v-else-if="item.post?.summary" class="fs-note">{{ item.post.summary }}</p>
            <div class="fs-meta">
              <span>{{ item.post?.author?.nickname || '作者' }}</span>
              <span>·</span>
              <span>{{ item.post?.readingMinutes || 5 }} 分钟</span>
              <span>·</span>
              <span>{{ fmtDate(item.post?.publishedAt) }}</span>
            </div>
          </div>
        </NuxtLink>
      </div>
    </div>
  </section>
</template>