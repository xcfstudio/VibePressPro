<template>
  <div class="container section">
    <h1 class="page-title">搜索</h1>
    <div class="search-box">
      <input v-model="keyword" @keyup.enter="doSearch" placeholder="输入关键词搜索文章……" />
      <button @click="doSearch">搜索</button>
    </div>
    <template v-if="searched">
      <p class="page-subtitle" style="margin-top:24px">找到 {{ total }} 条结果</p>
      <div v-for="p in results" :key="p.id" class="search-result">
        <NuxtLink :to="`/post/${p.slug}`" class="result-title">{{ p.title }}</NuxtLink>
        <p class="result-summary">{{ p.summary }}</p>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
const route = useRoute()
const router = useRouter()
const api = usePublicApi()
const keyword = ref((route.query.q as string) || '')
const searched = ref(!!keyword.value)
const results = ref<any[]>([])
const total = ref(0)

async function doSearch() {
  if (!keyword.value.trim()) return
  await router.push({ path: '/search', query: { q: keyword.value } })
  const data: any = await api.get('/search', { q: keyword.value, page: 1, pageSize: 20 })
  results.value = data.list
  total.value = data.total
  searched.value = true
}

onMounted(async () => {
  if (keyword.value) {
    const data: any = await api.get('/search', { q: keyword.value, page: 1, pageSize: 20 })
    results.value = data.list
    total.value = data.total
  }
})
useSeoMeta({ title: '搜索' })
useNoIndex()
</script>

<style scoped>
.search-box { display: flex; gap: 10px; max-width: 600px; }
.search-box input { flex: 1; padding: 14px 18px; border: 1px solid var(--border); border-radius: 10px; font-size: 16px; }
.search-box button { padding: 14px 28px; background: var(--primary); color: #fff; border: none; border-radius: 10px; cursor: pointer; font-size: 16px; }
.search-result { padding: 20px 0; border-bottom: 1px solid var(--border); }
.result-title { font-size: 19px; font-weight: 700; }
.result-title:hover { color: var(--primary); }
.result-summary { color: var(--text-light); margin: 8px 0 0; }
</style>