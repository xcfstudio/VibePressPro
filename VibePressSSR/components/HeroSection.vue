<script setup lang="ts">
const props = defineProps<{
  title: string
  description?: string
  stats?: { totalPosts?: number; totalVisits?: number; totalComments?: number; todayVisits?: number } | null
}>()

function formatNum(n?: number) {
  if (n == null || isNaN(n)) return '0'
  if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + 'w'
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k'
  return String(n)
}
</script>

<template>
  <section class="hero-card">
    <div class="hero-card-inner">
      <span class="corner tl"></span>
      <span class="corner tr"></span>
      <span class="corner bl"></span>
      <span class="corner br"></span>
      <span class="hero-eyebrow"><span class="dot"></span> WELCOME TO {{ (props.title || '').toUpperCase() }}</span>
      <h1 class="hero-title">{{ props.title }}</h1>
      <p v-if="props.description" class="hero-desc">{{ props.description }}</p>
      <div class="hero-cta">
        <a href="#posts" class="btn btn-primary hero-btn">开始阅读 <span class="arr">→</span></a>
        <NuxtLink to="/archive" class="btn btn-outline hero-btn">浏览归档</NuxtLink>
      </div>
      <div v-if="props.stats" class="hero-stats">
        <div class="hero-stat"><span class="num">{{ formatNum(props.stats.totalPosts) }}</span><span class="label">篇文章</span></div>
        <span class="sep"></span>
        <div class="hero-stat"><span class="num">{{ formatNum(props.stats.totalVisits) }}</span><span class="label">累计阅读</span></div>
        <span class="sep"></span>
        <div class="hero-stat"><span class="num">{{ formatNum(props.stats.totalComments) }}</span><span class="label">条评论</span></div>
        <span class="sep"></span>
        <div class="hero-stat"><span class="num">{{ formatNum(props.stats.todayVisits) }}</span><span class="label">今日访问</span></div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero-card {
  max-width: 1100px;
  margin: clamp(32px, 6vw, 48px) auto clamp(36px, 5vw, 56px);
  padding: 0 20px;
}
.hero-card-inner {
  position: relative;
  overflow: hidden;
  isolation: isolate;
  text-align: center;
  padding: clamp(52px, 9vw, 88px) clamp(24px, 6vw, 56px);
  background: var(--hero-bg);
  border: 1px solid var(--hero-border);
  border-radius: 24px;
  box-shadow: var(--hero-shadow);
}
/* 霓虹辉光层 */
.hero-card-inner::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 0;
  background: var(--hero-glow-1), var(--hero-glow-2), var(--hero-glow-3);
  pointer-events: none;
}
/* 科技网格 */
.hero-card-inner::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 0;
  background-image:
    linear-gradient(var(--hero-grid-color) 1px, transparent 1px),
    linear-gradient(90deg, var(--hero-grid-color) 1px, transparent 1px);
  background-size: 42px 42px;
  -webkit-mask-image: radial-gradient(ellipse at center, #000 25%, transparent 80%);
  mask-image: radial-gradient(ellipse at center, #000 25%, transparent 80%);
  pointer-events: none;
}
/* HUD 四角 */
.corner {
  position: absolute;
  width: 18px; height: 18px;
  border: 2px solid var(--hero-corner);
  z-index: 2;
  pointer-events: none;
  filter: drop-shadow(0 0 4px var(--hero-corner));
}
.corner.tl { top: 12px; left: 12px; border-right: none; border-bottom: none; border-radius: 6px 0 0 0; }
.corner.tr { top: 12px; right: 12px; border-left: none; border-bottom: none; border-radius: 0 6px 0 0; }
.corner.bl { bottom: 12px; left: 12px; border-right: none; border-top: none; border-radius: 0 0 0 6px; }
.corner.br { bottom: 12px; right: 12px; border-left: none; border-top: none; border-radius: 0 0 6px 0; }

.hero-eyebrow {
  position: relative;
  z-index: 1;
  display: inline-flex; align-items: center; gap: 8px;
  margin: 0 0 20px; padding: 6px 16px;
  font-size: 12px; letter-spacing: 2.5px; font-weight: 700; text-transform: uppercase;
  color: var(--hero-eyebrow-text);
  background: var(--hero-eyebrow-bg);
  border: 1px solid var(--hero-eyebrow-border);
  border-radius: 999px;
  box-shadow: var(--hero-eyebrow-shadow);
}
.hero-eyebrow .dot {
  width: 6px; height: 6px; border-radius: 50%;
  background: #34d399;
  box-shadow: 0 0 10px #34d399, 0 0 4px #34d399;
  animation: hero-pulse 2s ease-in-out infinite;
}
@keyframes hero-pulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: .45; transform: scale(.75); } }

.hero-title {
  position: relative;
  z-index: 1;
  margin: 0 0 16px;
  font-size: clamp(34px, 6vw, 58px);
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -1px;
  background: var(--hero-title-grad);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  filter: drop-shadow(0 0 22px var(--hero-title-glow));
}
.hero-desc {
  position: relative;
  z-index: 1;
  margin: 0 auto 32px;
  max-width: 580px;
  font-size: clamp(14px, 1.8vw, 16px);
  line-height: 1.8;
  color: var(--hero-text-dim);
}
.hero-cta { position: relative; z-index: 1; display: flex; gap: 12px; flex-wrap: wrap; justify-content: center; margin-bottom: 40px; }
.hero-btn { padding: 12px 28px; font-size: 14px; }
.btn-primary.hero-btn { box-shadow: 0 6px 22px rgba(var(--primary-rgb), .5), 0 0 24px rgba(var(--primary-rgb), .25); }
.btn-primary.hero-btn:hover { box-shadow: 0 10px 28px rgba(var(--primary-rgb), .65), 0 0 36px rgba(var(--primary-rgb), .4); }
.btn-outline.hero-btn {
  background: var(--hero-outline-bg);
  color: var(--hero-outline-text);
  border-color: var(--hero-outline-border);
  backdrop-filter: blur(6px);
}
.btn-outline.hero-btn:hover {
  background: rgba(var(--primary-rgb), .18);
  border-color: var(--hero-outline-border);
  color: var(--hero-outline-text);
  filter: brightness(1.12);
  box-shadow: 0 0 22px rgba(var(--primary-rgb), .35);
}
.hero-btn .arr { display: inline-block; transition: transform .25s; }
.hero-btn:hover .arr { transform: translateX(4px); }

.hero-stats {
  position: relative;
  z-index: 1;
  display: flex; align-items: center; justify-content: center; gap: clamp(14px, 3vw, 30px);
  flex-wrap: wrap;
  padding-top: 28px;
  border-top: 1px solid var(--hero-stat-line);
  max-width: 720px; margin: 0 auto;
}
.hero-stat { display: flex; flex-direction: column; gap: 2px; min-width: 80px; }
.hero-stat .num {
  font-size: clamp(24px, 3vw, 32px); font-weight: 800;
  background: var(--hero-title-grad);
  -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent;
  filter: drop-shadow(0 0 14px var(--hero-num-glow));
}
.hero-stat .label { font-size: 12px; color: var(--hero-text-dim); letter-spacing: .5px; opacity: .85; }
.hero-stats .sep {
  width: 1px; height: 32px;
  background: linear-gradient(to bottom, transparent, var(--hero-stat-line), transparent);
}

@media (max-width: 640px) {
  .hero-card { margin-top: 24px; margin-bottom: 28px; }
  .hero-card-inner { padding: 44px 20px; }
  .corner { width: 14px; height: 14px; }
  .corner.tl, .corner.tr { top: 8px; }
  .corner.bl, .corner.br { bottom: 8px; }
  .corner.tl, .corner.bl { left: 8px; }
  .corner.tr, .corner.br { right: 8px; }
  .hero-stats { gap: 16px; padding-top: 22px; }
  .hero-stats .sep { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  .hero-eyebrow .dot { animation: none; }
  .hero-btn, .hero-btn .arr { transition: none; }
}
</style>