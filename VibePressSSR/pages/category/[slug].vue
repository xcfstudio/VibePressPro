<template>
  <div class="container section">
    <h1 class="page-title">分类：{{ categoryName }}</h1>
    <p class="page-subtitle">共 {{ total }} 篇文章</p>
    <div class="post-grid">
      <NuxtLink v-for="p in posts" :key="p.id" :to="`/post/${p.slug}`" class="post-card">
        <div class="post-card-body">
          <h2 class="post-card-title">{{ p.title }}</h2>
          <p class="post-card-summary">{{ p.summary }}</p>
          <div class="post-card-meta"><span>{{ formatDate(p.publishedAt) }}</span><span>·</span><span>{{ p.views }} 阅读</span></div>
        </div>
      </NuxtLink>
    </div>
  </div>
</template>

<script setup lang="ts">
const route = useRoute()
const api = usePublicApi()
const slug = computed(() => route.params.slug as string)
const { data: categories } = await useAsyncData('cats', () => api.get<any[]>('/category'))
const flatten = (arr: any[]): any[] => arr.flatMap(c => [c, ...(c.children || [])])
const categoryName = computed(() => flatten(categories.value || []).find(c => c.slug === slug.value)?.name || slug.value)
const { data: result } = await useAsyncData(`cat-${slug.value}`, () => api.get('/post', { categoryId: findId(), pageSize: 50 }))
function findId() { return flatten(categories.value || []).find(c => c.slug === slug.value)?.id }
const posts = computed(() => result.value?.list || [])
const total = computed(() => result.value?.total || 0)
function formatDate(v: string) { return v ? new Date(v).toLocaleDateString('zh-CN') : '' }
useSeoMeta({
  title: () => `分类：${categoryName.value}`,
  description: () => `「${categoryName.value}」分类下的全部文章`,
  ogTitle: () => `分类：${categoryName.value}`,
})
useCanonical()
</script>