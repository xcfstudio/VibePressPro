<template>
  <div
    class="hero-carousel"
    :style="carouselStyle"
    @mouseenter="pause"
    @mouseleave="resume"
    @touchstart="onTouchStart"
    @touchend="onTouchEnd"
  >
    <div class="slides-track">
      <div
        v-for="(b, i) in banners"
        :key="b.id"
        class="slide"
        :class="{ active: i === current }"
        :style="{ backgroundImage: `url(${b.imageUrl})` }"
      >
        <div class="slide-overlay"></div>
        <div class="slide-content">
          <h2 v-if="b.title" class="slide-title">{{ b.title }}</h2>
          <p v-if="b.description" class="slide-desc">{{ b.description }}</p>
          <a v-if="b.linkUrl" :href="b.linkUrl" class="slide-cta" target="_blank" rel="noopener noreferrer">
            查看详情
            <span class="cta-arrow">→</span>
          </a>
        </div>
      </div>
    </div>

    <button v-if="banners.length > 1" class="nav-btn prev" @click="prev" aria-label="上一张">
      <svg viewBox="0 0 24 24" width="22" height="22"><path d="M15 18l-6-6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </button>
    <button v-if="banners.length > 1" class="nav-btn next" @click="next" aria-label="下一张">
      <svg viewBox="0 0 24 24" width="22" height="22"><path d="M9 18l6-6-6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </button>

    <div v-if="banners.length > 1" class="dots">
      <button
        v-for="(b, i) in banners"
        :key="b.id"
        class="dot"
        :class="{ active: i === current }"
        @click="go(i)"
        :aria-label="`第 ${i + 1} 张`"
      ></button>
    </div>
  </div>
</template>

<script setup lang="ts">
interface Banner { id: number; title: string; description: string; imageUrl: string; linkUrl: string }

const props = withDefaults(defineProps<{ banners: Banner[]; interval?: number }>(), { interval: 5000 })

const current = ref(0)
let timer: any = null
const intervalMs = computed(() => (props.interval && props.interval > 0 ? props.interval : 5000))

function next() { current.value = (current.value + 1) % props.banners.length }
function prev() { current.value = (current.value - 1 + props.banners.length) % props.banners.length }
function go(i: number) { current.value = i }

function start() {
  stop()
  if (props.banners.length > 1) timer = setInterval(next, intervalMs.value)
}
function stop() { if (timer) { clearInterval(timer); timer = null } }
function pause() { stop() }
function resume() { start() }

let touchStartX = 0
function onTouchStart(e: TouchEvent) { touchStartX = e.touches[0].clientX }
function onTouchEnd(e: TouchEvent) {
  const dx = e.changedTouches[0].clientX - touchStartX
  if (Math.abs(dx) > 50) dx < 0 ? next() : prev()
}

watch(() => props.banners.length, () => { if (current.value >= props.banners.length) current.value = 0 })
// 间隔配置变化时，若轮播正在运行则以新间隔重启（不影响鼠标悬停暂停态）
watch(intervalMs, () => { if (timer) start() })

onMounted(start)
onBeforeUnmount(stop)

// 根据 banner 图片真实尺寸动态设置容器宽高比，避免长条图被 cover 裁掉两端
// 取所有图中最宽扁的比例（max width/height），保证每张图都不会被裁左右（最多裁上下）
const aspectRatio = ref('')
const carouselStyle = computed(() => (aspectRatio.value ? { aspectRatio: aspectRatio.value } : {}))

function measureBannerRatios() {
  const list = props.banners || []
  if (!list.length) { aspectRatio.value = ''; return }
  let maxRatio = 0
  let done = 0
  const total = list.length
  const finish = () => {
    done++
    if (done === total && maxRatio > 0) aspectRatio.value = String(maxRatio)
  }
  for (const b of list) {
    if (!b.imageUrl) { finish(); continue }
    const img = new Image()
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        const r = img.naturalWidth / img.naturalHeight
        if (r > maxRatio) maxRatio = r
      }
      finish()
    }
    img.onerror = finish
    img.src = b.imageUrl
  }
}
onMounted(measureBannerRatios)
watch(() => (props.banners || []).map((b) => b.imageUrl).join('|'), measureBannerRatios)
</script>

<style scoped>
.hero-carousel {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 5.5;
  min-height: 240px;
  /* 高度上限：图片比例偏矮时不被无限拉高，超出部分由 cover 裁掉上下 */
  max-height: 350px;
  border-radius: var(--radius-lg);
  overflow: hidden;
  box-shadow: var(--shadow-lg);
  margin-bottom: clamp(28px, 5vw, 44px);
  background: #111827;
}

.slides-track { position: absolute; inset: 0; }
.slide {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center;
  opacity: 0;
  transition: opacity 0.9s ease;
  pointer-events: none;
}
.slide.active { opacity: 1; pointer-events: auto; }

.slide-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgba(17,24,39,.68) 0%, rgba(17,24,39,.25) 45%, rgba(17,24,39,.1) 70%, rgba(17,24,39,.35) 100%);
}

.slide-content {
  position: relative;
  z-index: 1;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  margin-left: 50px;
  padding: clamp(20px, 5vw, 56px);
  max-width: 70%;
  color: #fff;
}
.slide-title {
  font-size: clamp(22px, 4vw, 40px);
  font-weight: 800;
  margin: 0 0 12px;
  line-height: 1.25;
  letter-spacing: -0.5px;
  text-shadow: 0 2px 12px rgba(0,0,0,.4);
  animation: slideUp .8s ease both;
}
.slide.active .slide-title { animation: slideUp .8s ease both; }
.slide-desc {
  font-size: clamp(13px, 1.8vw, 17px);
  margin: 0 0 20px;
  line-height: 1.6;
  opacity: .92;
  text-shadow: 0 1px 6px rgba(0,0,0,.4);
}
.slide-cta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 10px 22px;
  background: #fff;
  color: #1f2937;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 600;
  width: fit-content;
  transition: transform .2s, box-shadow .2s;
  box-shadow: 0 4px 14px rgba(0,0,0,.25);
}
.slide-cta:hover { transform: translateY(-2px); box-shadow: 0 8px 22px rgba(0,0,0,.32); }
.cta-arrow { transition: transform .2s; }
.slide-cta:hover .cta-arrow { transform: translateX(3px); }

@keyframes slideUp {
  from { opacity: 0; transform: translateY(18px); }
  to { opacity: 1; transform: translateY(0); }
}

.nav-btn {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 42px; height: 42px;
  border-radius: 50%;
  border: none;
  background: rgba(255,255,255,.22);
  backdrop-filter: blur(6px);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background .2s, transform .2s;
  z-index: 2;
}
.nav-btn:hover { background: rgba(255,255,255,.38); transform: translateY(-50%) scale(1.08); }
.nav-btn.prev { left: 16px; }
.nav-btn.next { right: 16px; }

.dots {
  position: absolute;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 8px;
  z-index: 2;
}
.dot {
  width: 9px; height: 9px;
  border-radius: 50%;
  border: none;
  background: rgba(255,255,255,.5);
  cursor: pointer;
  transition: all .25s;
  padding: 0;
}
.dot.active { background: #fff; width: 26px; border-radius: 6px; }

@media (max-width: 768px) {
  /* 不再切到 4:3：保持长条比例让高度随宽度等比缩小，避免横幅两端被裁切 */
  .hero-carousel { min-height: 110px; max-height: 220px; border-radius: 14px; margin-bottom: 24px; }
  .slide-content { margin-left: 0; max-width: 92%; padding: 14px 16px 14px 48px; }
  .slide-title { margin-bottom: 6px; font-size: clamp(16px, 4.5vw, 22px); }
  .slide-desc { margin-bottom: 10px; font-size: 12px; display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; }
  .slide-cta { padding: 7px 14px; font-size: 12px; }
  .nav-btn { width: 32px; height: 32px; }
  .nav-btn.prev { left: 8px; }
  .nav-btn.next { right: 8px; }
  .dots { bottom: 8px; gap: 6px; }
  .dot { width: 6px; height: 6px; }
  .dot.active { width: 18px; }
}

@media (max-width: 420px) {
  /* 极窄屏高度有限，隐藏描述只保留标题与按钮，避免内容溢出 */
  .slide-desc { display: none; }
}
</style>