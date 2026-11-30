<template>
  <article class="container article-page" v-if="post">
    <header class="article-header">
      <div class="article-tags">
        <NuxtLink v-for="t in post.tags" :key="t.id" :to="`/tag/${t.slug}`" class="tag">{{ t.name }}</NuxtLink>
      </div>
      <h1 class="article-title">{{ post.title }}</h1>
      <div class="article-meta">
        <span class="author-avatar">{{ firstChar(post.author?.nickname, 'V') }}</span>
        <span>{{ post.author?.nickname || '管理员' }}</span>
        <span>·</span>
        <span>{{ formatDate(post.publishedAt || post.createdAt) }}</span>
        <span>·</span>
        <span>{{ liveViews }} 阅读</span>
        <span>·</span>
        <span>约 {{ post.readingMinutes }} 分钟</span>
      </div>
    </header>

    <img v-if="post.cover?.url" :src="post.cover.url" :alt="post.title" class="article-cover" />

    <!-- 关键：富文本内容在服务端渲染，v-html 输出已 sanitize 的 contentHtml -->
    <div class="article-content" v-html="post.contentHtml"></div>

    <div v-if="post.visibility === 'password'" class="locked-tip">
      此文章受密码保护
    </div>

    <div class="article-footer">
      <div class="tag-list">
        <NuxtLink v-for="t in post.tags" :key="t.id" :to="`/tag/${t.slug}`" class="tag"># {{ t.name }}</NuxtLink>
      </div>
      <div v-if="post.category" class="category-link">
        分类：<NuxtLink :to="`/category/${post.category.slug}`">{{ post.category.name }}</NuxtLink>
      </div>
    </div>

    <!-- 评论区 -->
    <section class="comments" v-if="post.allowComment">
      <h2 class="comments-title">评论 ({{ comments?.total || 0 }})</h2>
      <div class="comment-form">
        <textarea v-model="commentContent" placeholder="写下你的评论……" rows="3" />
        <div class="comment-form-row">
          <input v-model="commentName" placeholder="你的昵称（选填）" />
          <button @click="submitComment" :disabled="submitting">{{ submitting ? '提交中…' : '发表评论' }}</button>
        </div>
        <p v-if="auth.isLogin.value && !commentName.trim()" class="comment-hint">将以「{{ auth.displayName() }}」身份发表评论</p>
        <p v-if="commentMsg" class="comment-msg">{{ commentMsg }}</p>
      </div>
      <div v-for="c in comments?.list" :key="c.id" class="comment-item">
        <div class="comment-avatar">{{ firstChar(c.authorName, '') }}</div>
        <div class="comment-body">
          <div class="comment-author">{{ c.authorName }} <span v-if="pendingCommentIds.includes(c.id)" class="mod-badge">AI审核中</span><span class="comment-time">{{ formatDate(c.createdAt) }}</span></div>
          <div class="comment-content">{{ c.content }}</div>
          <div v-if="c.replies?.length" class="comment-replies">
            <div v-for="r in c.replies" :key="r.id" class="comment-item reply-item">
              <div class="comment-avatar">{{ firstChar(r.authorName, '') }}</div>
              <div class="comment-body">
                <div class="comment-author">{{ r.authorName }} <span v-if="pendingCommentIds.includes(r.id)" class="mod-badge">AI审核中</span><span class="comment-time">{{ formatDate(r.createdAt) }}</span></div>
                <div class="comment-content">{{ r.content }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <p v-if="!comments?.list?.length" class="empty-tip">暂无评论，来抢占沙发吧～</p>
    </section>
  </article>
</template>

<script setup lang="ts">
const route = useRoute()
const api = usePublicApi()
const auth = useAuth()
const slug = computed(() => route.params.slug as string)
const origin = useSiteOrigin()

const { data: setting } = await useAsyncData('site-setting', () => api.get('/setting/public'))
const { data: post, error } = await useAsyncData(`post-${slug.value}`, () => api.get('/post/' + slug.value))
const { data: comments, refresh: refreshComments } = await useAsyncData(`comments-${slug.value}`, () =>
  api.get('/comment', { postId: post.value?.id, pageSize: 50 }),
)

const commentContent = ref('')
const commentName = ref('')
const commentMsg = ref('')
const submitting = ref(false)
const pendingCommentIds = ref<number[]>([])
const liveViews = ref<number>(post.value?.views ?? 0)

if (error.value) {
  throw createError({ statusCode: 404, statusMessage: '文章不存在', fatal: true })
}

const coverImg = computed(() => toAbsoluteUrl(origin, post.value?.cover?.url))
useSeoMeta({
  title: () => post.value?.seoTitle || post.value?.title || '文章',
  description: () => post.value?.seoDescription || post.value?.summary || '',
  ogTitle: () => post.value?.seoTitle || post.value?.title || '',
  ogDescription: () => post.value?.summary || post.value?.seoDescription || '',
  ogType: () => 'article',
  articlePublishedTime: () => post.value?.publishedAt || post.value?.createdAt || undefined,
  articleModifiedTime: () => post.value?.updatedAt || post.value?.publishedAt || undefined,
  ogImage: () => coverImg.value || undefined,
  twitterImage: () => coverImg.value || undefined,
})
useCanonical()

const articleJsonLd = computed(() => {
  const p = post.value
  if (!p) return null
  const s: any = setting.value || {}
  const siteName = s['site.name'] || 'VibePress'
  const data: any = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: p.seoTitle || p.title,
    description: p.seoDescription || p.summary || '',
    datePublished: p.publishedAt || p.createdAt,
    dateModified: p.updatedAt || p.publishedAt || p.createdAt,
    author: { '@type': 'Person', name: p.author?.nickname || p.author?.username || siteName },
    publisher: { '@type': 'Organization', name: siteName },
    mainEntityOfPage: { '@type': 'WebPage', '@id': origin + route.path },
  }
  if (coverImg.value) data.image = [coverImg.value]
  return JSON.stringify(data)
})
useHead({ script: [{ type: 'application/ld+json', innerHTML: () => articleJsonLd.value }] })

// 上报阅读量并拉取实时统计（客户端静默）
onMounted(async () => {
  if (post.value?.id) {
    try { await api.post(`/stat/post/${post.value.id}/view`, {}) } catch { /* 静默 */ }
    try {
      const stat: any = await api.get(`/stat/post/${post.value.id}`)
      if (typeof stat?.pv === 'number') liveViews.value = stat.pv
    } catch { /* 静默 */ }
  }
})

function formatDate(v: string) { return v ? new Date(v).toLocaleDateString('zh-CN') : '' }

function findInList(list: any[], id: number): boolean {
  for (const c of list || []) {
    if (c.id === id) return true
    if (c.replies?.length && findInList(c.replies, id)) return true
  }
  return false
}

async function pollCommentStatus(id: number, attempts = 0) {
  if (attempts >= 10) {
    pendingCommentIds.value = pendingCommentIds.value.filter((x) => x !== id)
    return
  }
  await new Promise((r) => setTimeout(r, 3000))
  try { await refreshComments() } catch { /* 轮询失败忽略，下次继续 */ }
  if (!findInList(comments.value?.list, id)) {
    pendingCommentIds.value = pendingCommentIds.value.filter((x) => x !== id)
    commentMsg.value = '你的评论因内容问题未通过审核，已转人工复核'
    return
  }
  void pollCommentStatus(id, attempts + 1)
}

async function submitComment() {
  if (!commentContent.value.trim()) return
  submitting.value = true
  commentMsg.value = ''
  const draftContent = commentContent.value
  const draftName = commentName.value.trim() || (auth.isLogin.value ? auth.displayName() : '匿名访客')
  try {
    const res: any = await auth.post('/comment', {
      postId: post.value?.id,
      content: draftContent,
      authorName: draftName,
    })
    const newId = res?.id
    if (newId && comments.value?.list) {
      comments.value.list.unshift({
        id: newId, postId: post.value?.id, parentId: null,
        content: draftContent, authorName: draftName, avatar: null,
        createdAt: new Date().toISOString(),
      })
    }
    commentContent.value = ''
    commentMsg.value = res?.message || '评论已发布'
    if (newId && res?.aiStatus === 'pending') {
      pendingCommentIds.value.push(newId)
      void pollCommentStatus(newId)
    }
    await refreshComments()
  } catch (e: any) {
    commentMsg.value = e?.data?.msg || e?.message || '评论提交失败，请稍后重试'
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.article-page { max-width: 820px; padding-top: 40px; }
.article-header { text-align: center; margin-bottom: 32px; }
.article-tags { margin-bottom: 14px; display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
.article-title { font-size: clamp(28px, 6vw, 38px); font-weight: 800; line-height: 1.3; margin: 0 0 18px; }
.article-meta { display: flex; justify-content: center; align-items: center; gap: 8px; flex-wrap: wrap; color: var(--text-light); font-size: 14px; }
.author-avatar { width: 28px; height: 28px; background: var(--grad-brand); color: #fff; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 13px; }
.article-cover { width: 100%; max-height: 420px; object-fit: cover; border-radius: var(--radius); margin-bottom: 32px; }
.article-footer { display: flex; justify-content: space-between; align-items: center; margin-top: 48px; padding-top: 24px; border-top: 1px solid var(--border); }
.category-link a { color: var(--primary); }
.tag-list { display: flex; flex-wrap: wrap; gap: 8px; }
.comments { margin-top: 56px; padding-top: 32px; border-top: 1px solid var(--border); }
.comments-title { font-size: 24px; }
.comment-form textarea, .comment-form input { width: 100%; border: 1px solid var(--border); border-radius: 8px; padding: 12px; font-family: inherit; font-size: 14px; }
.comment-form-row { display: flex; gap: 10px; margin-top: 10px; }
.comment-form-row button { padding: 0 24px; background: var(--primary); color: #fff; border: none; border-radius: 8px; cursor: pointer; white-space: nowrap; }
.comment-form-row button:disabled { opacity: .6; }
.comment-msg { color: var(--primary); font-size: 14px; }
.comment-hint { color: var(--text-light); font-size: 12px; margin: 6px 0 0; }
.comment-item { display: flex; gap: 12px; padding: 20px 0; border-bottom: 1px solid var(--border); }
.comment-avatar { width: 38px; height: 38px; flex-shrink: 0; background: var(--primary-soft); color: var(--primary); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 700; }
.comment-author { font-weight: 600; }
.comment-time { color: var(--text-light); font-size: 12px; font-weight: normal; margin-left: 8px; }
.mod-badge { display: inline-block; margin-left: 8px; padding: 1px 8px; font-size: 11px; font-weight: normal; color: #b45309; background: #fef3c7; border-radius: 10px; vertical-align: middle; }
.comment-content { margin-top: 6px; color: #374151; }
.locked-tip { text-align: center; padding: 40px; background: var(--bg-soft); border-radius: var(--radius); }
@media (max-width: 768px) {
  .article-page { padding-top: 24px; }
  .article-footer { flex-direction: column; align-items: flex-start; gap: 12px; }
  .comment-form-row { flex-direction: column; }
  .comment-form-row button { width: 100%; height: 44px; }
}
</style>