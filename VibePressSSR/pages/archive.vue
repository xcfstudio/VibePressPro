<template>
  <div class="container section">
    <h1 class="page-title">文章归档</h1>
    <p class="page-subtitle">共 {{ total }} 篇文章</p>

    <div class="archive-toolcard">
      <div class="toolcard-row">
        <span class="toolcard-label">排序</span>
        <div class="sort-tabs">
          <button class="sort-tab" :class="{ active: sort === 'latest' }" @click="setSort('latest')">最新</button>
          <button class="sort-tab" :class="{ active: sort === 'hot' }" @click="setSort('hot')">最多阅读</button>
          <button class="sort-tab" :class="{ active: sort === 'oldest' }" @click="setSort('oldest')">最早</button>
        </div>
      </div>
      <div class="toolcard-row">
        <span class="toolcard-label">年份</span>
        <div class="chip-scroll">
          <button class="filter-chip" :class="{ active: !year }" @click="setYear(undefined)">全部</button>
          <button v-for="y in years" :key="y" class="filter-chip" :class="{ active: year === y }" @click="setYear(y)">{{ y }}</button>
        </div>
      </div>
      <div v-if="categories.length" class="toolcard-row">
        <span class="toolcard-label">分类</span>
        <div class="chip-scroll chip-wrap">
          <button class="filter-chip" :class="{ active: !categoryId }" @click="setCategory(undefined)">全部</button>
          <button v-for="c in categories" :key="c.id" class="filter-chip" :class="{ active: categoryId === c.id }" @click="setCategory(c.id)">{{ c.name }}</button>
        </div>
      </div>
      <div v-if="hasFilters" class="clear-row">
        <div class="active-tags">
          <span class="active-tags-label">已选：</span>
          <button v-for="f in activeFilters" :key="f.key" class="active-tag" @click="f.clear()">{{ f.label }}<em>×</em></button>
        </div>
        <button class="clear-filters" @click="clearFilters">清除筛选</button>
      </div>
    </div>

    <template v-if="sort === 'hot'">
      <div class="archive-flat">
        <NuxtLink v-for="p in posts" :key="p.id" :to="`/post/${p.slug}`" class="archive-item">
          <span class="archive-date">{{ formatDate(p.publishedAt) }}</span>
          <span class="archive-title">{{ p.title }}</span>
          <span class="archive-views">{{ p.views || 0 }} 阅读</span>
        </NuxtLink>
      </div>
    </template>
    <template v-else>
      <div v-for="group in grouped" :key="group.year" class="archive-group">
        <h2 class="archive-year">{{ group.year }}</h2>
        <NuxtLink v-for="p in group.items" :key="p.id" :to="`/post/${p.slug}`" class="archive-item">
          <span class="archive-date">{{ formatDate(p.publishedAt) }}</span>
          <span class="archive-title">{{ p.title }}</span>
        </NuxtLink>
      </div>
    </template>

    <div v-if="!posts.length" class="archive-empty">暂无符合条件的文章</div>

    <div v-if="totalPages > 1" class="pager">
      <button class="pager-btn" :disabled="page === 1" @click="goPage(page - 1)">上一页</button>
      <template v-for="(p, i) in pageNumbers" :key="i">
        <span v-if="p === '...'" class="pager-ellipsis">…</span>
        <button v-else class="pager-btn" :class="{ active: page === p }" @click="goPage(p as number)">{{ p }}</button>
      </template>
      <button class="pager-btn" :disabled="page === totalPages" @click="goPage(page + 1)">下一页</button>
    </div>
  </div>
</template>

<script setup lang="ts">
const route = useRoute()
const api = usePublicApi()
const pageSize = 20

const sort = computed<'latest' | 'hot' | 'oldest'>(() => {
  const s = route.query.sort
  return s === 'hot' || s === 'oldest' ? s : 'latest'
})
const year = computed(() => (route.query.year ? Number(route.query.year) : undefined))
const categoryId = computed(() => (route.query.categoryId ? Number(route.query.categoryId) : undefined))
const page = computed(() => Number(route.query.page) || 1)
const hasFilters = computed(() => !!year.value || !!categoryId.value || sort.value !== 'latest')

const params = computed(() => {
  const p: Record<string, any> = { page: page.value, pageSize, sort: sort.value }
  if (year.value) p.year = year.value
  if (categoryId.value) p.categoryId = categoryId.value
  return p
})

const { data: result } = await useAsyncData('archive', () => api.get('/post', params.value), { watch: [sort, year, categoryId, page] })
const { data: yearsData } = await useAsyncData('archive-years', () => api.get<number[]>('/post/years'))
const { data: categoriesData } = await useAsyncData('site-categories', () => api.get('/category'))

const posts = computed(() => result.value?.list || [])
const total = computed(() => result.value?.total || 0)
const years = computed(() => yearsData.value || [])
const categories = computed(() => categoriesData.value || [])

const sortLabels: Record<string, string> = { latest: '最新', hot: '最多阅读', oldest: '最早' }
const activeFilters = computed(() => {
  const list: { key: string; label: string; clear: () => void }[] = []
  if (sort.value !== 'latest') list.push({ key: 'sort', label: sortLabels[sort.value], clear: () => setSort('latest') })
  if (year.value) list.push({ key: 'year', label: `${year.value} 年`, clear: () => setYear(undefined) })
  if (categoryId.value) {
    const c = categories.value.find((x: any) => x.id === categoryId.value)
    list.push({ key: 'cat', label: c?.name || '分类', clear: () => setCategory(undefined) })
  }
  return list
})

const grouped = computed(() => {
  const g: Record<string, any[]> = {}
  for (const p of posts.value) {
    const y = p.publishedAt ? String(new Date(p.publishedAt).getFullYear()) : '未发布'
    ;(g[y] ||= []).push(p)
  }
  const desc = sort.value !== 'oldest'
  return Object.keys(g)
    .sort((a, b) => {
      const na = Number(a), nb = Number(b)
      if (Number.isNaN(na) || Number.isNaN(nb)) return a.localeCompare(b)
      return desc ? nb - na : na - nb
    })
    .map((y) => ({ year: y, items: g[y] }))
})

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)))
const pageNumbers = computed<(number | string)[]>(() => {
  const tp = totalPages.value, cur = page.value
  if (tp <= 7) return Array.from({ length: tp }, (_, i) => i + 1)
  const pages: (number | string)[] = [1]
  if (cur > 3) pages.push('...')
  for (let i = Math.max(2, cur - 1); i <= Math.min(tp - 1, cur + 1); i++) pages.push(i)
  if (cur < tp - 2) pages.push('...')
  pages.push(tp)
  return pages
})

function setSort(s: 'latest' | 'hot' | 'oldest') {
  if (sort.value === s) return
  navigateTo({ query: { ...route.query, sort: s, page: 1 } })
}
function setYear(y: number | undefined) {
  const q: Record<string, any> = { ...route.query }
  if (y) q.year = String(y); else delete q.year
  q.page = 1
  navigateTo({ query: q })
}
function setCategory(id: number | undefined) {
  const q: Record<string, any> = { ...route.query }
  if (id) q.categoryId = String(id); else delete q.categoryId
  q.page = 1
  navigateTo({ query: q })
}
function clearFilters() {
  navigateTo({ query: { page: 1 } })
}
function goPage(p: number) {
  if (p < 1 || p > totalPages.value || p === page.value) return
  navigateTo({ query: { ...route.query, page: p } })
}
function formatDate(v: string) { return v ? new Date(v).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' }) : '' }

useSeoMeta({ title: '归档', description: '按时间归档的全部文章列表', ogTitle: '归档' })
useCanonical()
</script>

<style scoped>
.page-subtitle { margin-bottom: 16px; }
.archive-toolcard {
  background: var(--bg-soft);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 16px 20px;
  margin-bottom: 28px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.toolcard-row { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
.toolcard-label { font-size: 13px; color: var(--text-light); min-width: 36px; font-weight: 600; }
.chip-scroll {
  display: flex; gap: 6px; flex: 1; min-width: 0;
  overflow-x: auto; padding-bottom: 2px; scrollbar-width: thin;
}
.chip-scroll::-webkit-scrollbar { height: 6px; }
.chip-scroll::-webkit-scrollbar-thumb { background: var(--border); border-radius: 3px; }
.chip-scroll::-webkit-scrollbar-track { background: transparent; }
.chip-wrap { flex-wrap: wrap; overflow: visible; }
.clear-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; border-top: 1px solid var(--border); padding-top: 12px; }
.active-tags { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; flex: 1; min-width: 0; }
.active-tags-label { font-size: 12px; color: var(--text-light); }
.active-tag {
  display: inline-flex; align-items: center; gap: 4px;
  background: var(--primary-soft); color: var(--primary); border: none;
  font-size: 12px; padding: 3px 10px; border-radius: 999px; cursor: pointer; transition: opacity .2s;
}
.active-tag:hover { opacity: .75; }
.active-tag em { font-style: normal; font-weight: 700; opacity: .7; }
.clear-filters {
  background: none; border: none; color: var(--text-light);
  font-size: 13px; cursor: pointer; padding: 4px 10px; border-radius: 6px; transition: color .2s; flex-shrink: 0;
}
.clear-filters:hover { color: var(--primary); }
.archive-group { margin-bottom: 28px; }
.archive-year { font-size: 22px; color: var(--primary); border-bottom: 2px solid var(--border); padding-bottom: 8px; margin-bottom: 4px; }
.archive-item { display: flex; gap: 20px; padding: 10px 0; border-bottom: 1px solid var(--border); }
.archive-item:hover .archive-title { color: var(--primary); }
.archive-date { color: var(--text-light); font-size: 14px; min-width: 60px; }
.archive-title { flex: 1; }
.archive-views { color: var(--text-light); font-size: 13px; }
.archive-empty { text-align: center; color: var(--text-light); padding: 60px 0; }
</style>