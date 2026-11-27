<script setup lang="ts">
const props = defineProps<{
  post: any
}>()

function fmtDate(d: string) {
  if (!d) return ''
  const date = new Date(d)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
</script>

<template>
  <NuxtLink :to="`/post/${props.post.slug}`" class="featured reveal">
    <div class="featured-cover">
      <img
        v-if="props.post.cover?.url"
        :src="props.post.cover.url"
        :alt="props.post.title"
        loading="lazy"
      />
      <div v-else class="featured-cover-ph">
        <span>{{ (props.post.title || '').slice(0, 1) }}</span>
      </div>
      <span class="featured-badge">★ 精选</span>
    </div>
    <div class="featured-body">
      <div class="featured-meta">
        <span v-if="props.post.category" class="cat">{{ props.post.category.name }}</span>
        <span>{{ fmtDate(props.post.publishedAt) }}</span>
      </div>
      <h2 class="featured-title">{{ props.post.title }}</h2>
      <p v-if="props.post.summary" class="featured-summary">{{ props.post.summary }}</p>
      <div class="featured-footer">
        <div class="featured-author">
          <img
            v-if="props.post.author?.avatar"
            :src="props.post.author.avatar"
            :alt="props.post.author.nickname"
          />
          <div v-else class="avatar-ph">{{ (props.post.author?.nickname || 'A').slice(0, 1) }}</div>
          <div class="author-info">
            <span class="author-name">{{ props.post.author?.nickname || '匿名' }}</span>
            <span class="author-sub">{{ props.post.views }} 阅读 · {{ props.post.readingMinutes || 1 }} 分钟</span>
          </div>
        </div>
        <span class="read-more">阅读全文 →</span>
      </div>
    </div>
  </NuxtLink>
</template>

<style scoped>
.featured {
  display: grid;
  grid-template-columns: 1.1fr 1fr;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 18px;
  overflow: hidden;
  margin-bottom: 28px;
  text-decoration: none;
  color: inherit;
  box-shadow: 0 1px 3px rgba(0,0,0,.04);
  transition: transform .3s, box-shadow .3s, border-color .3s;
}
.featured:hover {
  transform: translateY(-4px);
  box-shadow: 0 18px 40px rgba(var(--primary-rgb), .14);
  border-color: rgba(var(--primary-rgb), .35);
}
.featured-cover {
  position: relative;
  height: 320px;
  background: var(--primary-soft);
  overflow: hidden;
}
.featured-cover img {
  position: absolute;
  inset: 0;
  width: 100%; height: 100%;
  object-fit: cover;
  transition: transform .6s ease;
}
.featured:hover .featured-cover img { transform: scale(1.06); }
.featured-cover-ph {
  width: 100%; height: 100%;
  display: flex; align-items: center; justify-content: center;
  font-size: 56px; font-weight: 800;
  background: var(--grad-brand);
  color: rgba(255,255,255,.85);
}
.featured-badge {
  position: absolute; top: 16px; left: 16px;
  padding: 5px 12px;
  font-size: 12px; font-weight: 700;
  color: #fff;
  background: var(--grad-brand);
  border-radius: 999px;
  box-shadow: 0 4px 12px rgba(var(--primary-rgb), .4);
}
.featured-body {
  padding: 14px 18px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 8px;
  min-width: 0;
}
.featured-meta {
  display: flex; align-items: center; gap: 10px;
  font-size: 13px; color: var(--text-light);
}
.featured-meta .cat {
  padding: 3px 10px;
  background: var(--primary-soft);
  color: var(--primary);
  border-radius: 6px;
  font-weight: 600;
}
.featured-title {
  margin: 0;
  font-size: 19px;
  font-weight: 800;
  line-height: 1.35;
  letter-spacing: -0.3px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.featured-summary {
  margin: 0;
  color: var(--text-light);
  font-size: 13px;
  line-height: 1.55;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.featured-footer {
  display: flex; align-items: center; justify-content: space-between;
  gap: 12px; flex-wrap: wrap;
  padding-top: 8px;
  border-top: 1px solid var(--border);
}
.featured-author { display: flex; align-items: center; gap: 10px; }
.featured-author img, .avatar-ph {
  width: 30px; height: 30px;
  border-radius: 50%;
  object-fit: cover;
}
.avatar-ph {
  background: var(--grad-brand);
  color: #fff;
  display: flex; align-items: center; justify-content: center;
  font-weight: 700;
}
.author-info { display: flex; flex-direction: column; line-height: 1.3; }
.author-name { font-size: 13px; font-weight: 600; color: var(--text); }
.author-sub { font-size: 12px; color: var(--text-light); }
.read-more { font-size: 13px; font-weight: 600; color: var(--primary); }

@media (max-width: 760px) {
  .featured { grid-template-columns: 1fr; margin-bottom: 24px; }
  .featured-cover { height: 200px; }
  .featured-body { padding: 12px 14px; }
  .featured-title { font-size: 17px; }
}
</style>