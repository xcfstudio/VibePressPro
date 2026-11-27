<template>
  <div class="container section">
    <h1 class="page-title">标签：#{{ tagName }}</h1>
    <p class="page-subtitle">共 {{ total }} 篇文章</p>
    <div class="post-grid">
      <NuxtLink v-for="p in posts" :key="p.id" :to="`/post/${p.slug}`" class="post-card">
        <div class="post-card-body">
          <h2 class="post-card-title">{{ p.title }}</h2>
          <p class="post-card-summary">{{ p.summary }}</p>
        </div>
      </NuxtLink>
    </div>
  </div>
</template>

<script setup lang="ts">
const route = useRoute()
const api = usePublicApi()
const slug = computed(() => route.params.slug as string)
const { data: tags } = await useAsyncData('tags', () => api.get<any[]>('/tag'))
const tagName = computed(() => (tags.value || []).find(t => t.slug === slug.value)?.name || slug.value)
const { data: result } = await useAsyncData(`tag-${slug.value}`, () => api.get('/post', { tagId: (tags.value || []).find(t => t.slug === slug.value)?.id, pageSize: 50 }))
const posts = computed(() => result.value?.list || [])
const total = computed(() => result.value?.total || 0)
useSeoMeta({
  title: () => `标签：#${tagName.value}`,
  description: () => `标签「${tagName.value}」下的全部文章`,
  ogTitle: () => `标签：#${tagName.value}`,
})
useCanonical()
</script>