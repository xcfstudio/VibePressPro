<template>
  <div class="page-frame" v-if="page">
    <iframe
      ref="iframeRef"
      class="page-frame__iframe"
      :srcdoc="page.contentHtml"
      :title="page.title"
      sandbox="allow-scripts allow-same-origin allow-popups"
      @load="fitIframe"
    ></iframe>
  </div>
</template>

<script setup lang="ts">
const route = useRoute()
const api = usePublicApi()
const slug = computed(() => route.params.slug as string)
const { data: page, error } = await useAsyncData(`page-${slug.value}`, () => api.get('/page/' + slug.value))
if (error.value) throw createError({ statusCode: 404, statusMessage: '页面不存在', fatal: true })
useSeoMeta({
  title: () => page.value?.seoTitle || page.value?.title || '页面',
  description: () => page.value?.seoDescription || '',
  ogTitle: () => page.value?.seoTitle || page.value?.title || '',
})
useCanonical()

const iframeRef = ref<HTMLIFrameElement | null>(null)

function fitIframe() {
  const iframe = iframeRef.value
  if (!iframe || !process.client) return
  const doc = iframe.contentDocument || iframe.contentWindow?.document
  if (!doc) return
  const resize = () => {
    const h = Math.max(doc.documentElement.scrollHeight, doc.body?.scrollHeight || 0)
    if (h > 0) iframe.style.height = h + 'px'
  }
  resize()
  // 图片/字体/Tailwind CDN 等异步资源加载后高度会变化，持续监听一段时间
  const ro = new ResizeObserver(resize)
  if (doc.body) ro.observe(doc.body)
  setTimeout(resize, 400)
  setTimeout(resize, 1200)
  setTimeout(resize, 2500)
}
</script>

<style scoped>
.page-frame { width: 100%; padding-top: 32px; }
.page-frame__iframe {
  width: 100%;
  min-height: 500px;
  border: 0;
  display: block;
  background: transparent;
}
@media (max-width: 768px) {
  .page-frame { padding-top: 20px; }
}
</style>