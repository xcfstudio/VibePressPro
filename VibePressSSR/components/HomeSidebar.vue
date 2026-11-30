<script setup lang="ts">
const props = defineProps<{
  hotPosts: any[]
  tags: any[]
  categories: any[]
  recentComments: any[]
  author?: { name?: string; avatar?: string; bio?: string; social?: any[] } | null
}>()

const socialIcons: Record<string, string> = {
  github: 'M12 .5C5.7.5.5 5.7.5 12c0 5.1 3.3 9.4 7.9 10.9.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.3-1.3-1.7-1.3-1.7-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.7 1.3 3.4 1 .1-.8.4-1.3.8-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6 4.6-1.5 7.9-5.8 7.9-10.9C23.5 5.7 18.3.5 12 .5z',
  twitter: 'M22 5.9c-.7.3-1.5.5-2.3.6.8-.5 1.5-1.3 1.8-2.2-.8.5-1.7.8-2.6 1A4.1 4.1 0 0 0 11.9 9c0 .3 0 .6.1.9A11.6 11.6 0 0 1 3.4 4.8a4.1 4.1 0 0 0 1.3 5.5c-.7 0-1.3-.2-1.9-.5v.1a4.1 4.1 0 0 0 3.3 4c-.6.2-1.2.2-1.9.1a4.1 4.1 0 0 0 3.8 2.9A8.3 8.3 0 0 1 2 18.6a11.7 11.7 0 0 0 6.3 1.8c7.5 0 11.7-6.3 11.7-11.7v-.5c.8-.6 1.5-1.3 2-2.3z',
  rss: 'M4 11a9 9 0 0 1 9 9M4 4a16 16 0 0 1 16 16M5 19a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  email: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm0 2 8 6 8-6',
  weibo: 'M10 14c-3 0-5 1.5-5 3.5S7 21 10 21s5-1.5 5-3.5S13 14 10 14zm8-6c-1 0-2 .5-2 1.5 0 .3-.1.6-.2.9-.2.4-.4.6-.6.6-.2 0-.4-.2-.4-.5 0-.3.1-.7.2-1 .1-.4.1-.7.1-.9 0-1.4-1-2.6-3-2.6S9 7.6 9 9c0 1 .4 1.7 1 2.2.4.3.6.5.6.9 0 .4-.4.7-1 .7-.8 0-2.3-.6-2.3-2.4 0-2.5 2.6-4.4 6-4.4 4 0 6.7 1.7 6.7 4.1 0 2.2-1.8 3.5-4 3.5-.5 0-1 0-1.4-.2-.2-.1-.4 0-.5.2-.1.3 0 .5.3.7.5.3 1.3.4 2 .4 3 0 5.4-1.9 5.4-5C21 9.1 19.7 8 18 8z',
  bilibili: 'M7 2h2l1 2h4l1-2h2v2h2a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2V2zm0 6v2m3-2v2m3-2v2m3-2v2',
}
function socialIcon(platform: string) {
  return socialIcons[(platform || '').toLowerCase()] || socialIcons.email
}
function socialLabel(platform: string) {
  return firstChar(platform, 'link').toUpperCase()
}

const now = useNow()

const flatCats = computed(() => {
  const out: any[] = []
  const walk = (list: any[], depth: number) => {
    for (const c of list || []) {
      out.push({ ...c, _depth: depth })
      if (c.children?.length) walk(c.children, depth + 1)
    }
  }
  walk(props.categories, 0)
  return out
})

function fmtDate(d: string) {
  if (!d) return ''
  const date = new Date(d)
  const diff = now.value - date.getTime()
  const day = 86400000
  if (diff < day) return '今天'
  if (diff < day * 2) return '昨天'
  if (diff < day * 7) return `${Math.floor(diff / day)} 天前`
  return `${date.getMonth() + 1}-${date.getDate()}`
}
function tagColor(i: number) {
  const colors = [
    'rgba(99,102,241,.12)', 'rgba(34,211,238,.14)', 'rgba(244,114,182,.14)',
    'rgba(52,211,153,.14)', 'rgba(251,146,60,.14)', 'rgba(168,85,247,.14)',
  ]
  return colors[i % colors.length]
}
</script>

<template>
  <aside class="home-side">
    <div v-if="author?.name" class="side-card author-card reveal">
      <div class="author-avatar-wrap">
        <img v-if="author.avatar" :src="author.avatar" :alt="author.name" loading="lazy" />
        <div v-else class="author-avatar-ph">{{ firstChar(author.name, '?').toUpperCase() }}</div>
      </div>
      <h3 class="author-card-name">{{ author.name }}</h3>
      <p v-if="author.bio" class="author-card-bio">{{ author.bio }}</p>
      <div v-if="author.social?.length" class="author-social">
        <a
          v-for="(s, i) in author.social"
          :key="i"
          :href="s.url"
          :title="s.name || s.platform"
          target="_blank"
          rel="noopener noreferrer"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path :d="socialIcon(s.platform)"></path></svg>
        </a>
      </div>
    </div>

    <div v-if="hotPosts?.length" class="side-card reveal">
      <h3 class="side-card-title">热门阅读</h3>
      <ol class="hot-list">
        <li v-for="(p, i) in hotPosts" :key="p.id">
          <NuxtLink :to="`/post/${p.slug}`" class="hot-item">
            <span class="hot-rank" :class="{ top: i < 3 }">{{ i + 1 }}</span>
            <span class="hot-text">
              <span class="hot-title">{{ p.title }}</span>
              <span class="hot-meta">{{ p.views }} 阅读</span>
            </span>
          </NuxtLink>
        </li>
      </ol>
    </div>

    <div v-if="recentComments?.length" class="side-card reveal">
      <h3 class="side-card-title">最新评论</h3>
      <ul class="comment-list">
        <li v-for="c in recentComments" :key="c.id">
          <NuxtLink :to="`/post/${c.postSlug}#comments`" class="comment-item">
            <div class="comment-avatar">
              <img v-if="c.avatar" :src="c.avatar" :alt="c.authorName" />
              <div v-else class="avatar-ph">{{ (c.authorName || '匿').slice(0, 1) }}</div>
            </div>
            <div class="comment-body">
              <div class="comment-head">
                <span class="comment-name">{{ c.authorName }}</span>
                <span class="comment-date">{{ fmtDate(c.createdAt) }}</span>
              </div>
              <p class="comment-text">{{ c.content }}</p>
              <span class="comment-post">@ {{ c.postTitle }}</span>
            </div>
          </NuxtLink>
        </li>
      </ul>
    </div>

    <div v-if="tags?.length" class="side-card reveal">
      <h3 class="side-card-title">标签云</h3>
      <div class="tag-cloud">
        <NuxtLink
          v-for="(t, i) in tags"
          :key="t.id"
          :to="`/tag/${t.slug}`"
          class="tag-pill"
          :style="{ background: tagColor(i) }"
        >
          {{ t.name }}<span v-if="t.postCount != null" class="tag-count">{{ t.postCount }}</span>
        </NuxtLink>
      </div>
    </div>

    <div v-if="categories?.length" class="side-card reveal">
      <h3 class="side-card-title">分类</h3>
      <ul class="cat-list">
        <li v-for="c in flatCats" :key="c.id">
          <NuxtLink :to="`/category/${c.slug}`" class="cat-item" :style="{ paddingLeft: (c._depth || 0) * 14 + 10 + 'px' }">
            <span class="cat-dot"></span>
            <span class="cat-name">{{ c.name }}</span>
            <span v-if="c.postCount != null" class="cat-count">{{ c.postCount }}</span>
          </NuxtLink>
        </li>
      </ul>
    </div>
  </aside>
</template>

<style scoped>
.hot-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.hot-item {
  display: flex; align-items: center; gap: 12px;
  padding: 10px 0;
  text-decoration: none;
  color: inherit;
  border-bottom: 1px dashed var(--border);
  transition: color .2s;
}
.hot-item:last-child { border-bottom: none; }
.hot-item:hover .hot-title { color: var(--primary); }
.hot-rank {
  flex-shrink: 0;
  width: 26px; height: 26px;
  display: flex; align-items: center; justify-content: center;
  border-radius: 8px;
  font-size: 13px; font-weight: 700;
  background: var(--primary-soft);
  color: var(--primary);
}
.hot-rank.top { background: var(--grad-brand); color: #fff; }
.hot-text { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.hot-title {
  font-size: 14px; font-weight: 500; line-height: 1.4;
  display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden;
  transition: color .2s;
}
.hot-meta { font-size: 12px; color: var(--text-light); }

.comment-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 16px; }
.comment-item { display: flex; gap: 10px; text-decoration: none; color: inherit; }
.comment-item:hover .comment-text { color: var(--primary); }
.comment-avatar { flex-shrink: 0; }
.comment-avatar img, .avatar-ph { width: 34px; height: 34px; border-radius: 50%; object-fit: cover; }
.avatar-ph { background: var(--grad-brand); color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; }
.comment-body { min-width: 0; flex: 1; }
.comment-head { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 3px; }
.comment-name { font-size: 13px; font-weight: 600; }
.comment-date { font-size: 11px; color: var(--text-light); flex-shrink: 0; }
.comment-text {
  margin: 0 0 4px;
  font-size: 13px; color: var(--text-light); line-height: 1.5;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  transition: color .2s;
}
.comment-post { font-size: 11px; color: var(--primary); font-weight: 500; }

.tag-cloud { display: flex; flex-wrap: wrap; gap: 8px; }
.tag-pill {
  display: inline-flex; align-items: center; gap: 5px;
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 13px;
  color: var(--text);
  text-decoration: none;
  transition: transform .2s, opacity .2s;
}
.tag-pill:hover { transform: translateY(-2px); opacity: .85; }
.tag-count { font-size: 11px; opacity: .6; }

.cat-list { list-style: none; margin: 0; padding: 0; }
.cat-item {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 0;
  border-bottom: 1px dashed var(--border);
  text-decoration: none; color: inherit;
  font-size: 14px;
  transition: color .2s;
}
.cat-item:last-child { border-bottom: none; }
.cat-item:hover { color: var(--primary); }
.cat-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--grad-brand); flex-shrink: 0; }
.cat-name { flex: 1; }
.cat-count {
  font-size: 12px; color: var(--text-light);
  background: var(--bg-soft); padding: 1px 8px; border-radius: 999px;
}
</style>