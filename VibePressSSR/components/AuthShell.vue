<script setup lang="ts">
interface Props {
  eyebrow?: string
  title: string
  subtitle?: string
  brandTitle?: string
  brandDesc?: string
  features?: string[]
}
withDefaults(defineProps<Props>(), {
  eyebrow: 'WELCOME',
  subtitle: '',
  brandTitle: '记录思考 · 分享技术',
  brandDesc: '加入 VibePress，与志同道合的创作者一起，沉淀知识、交流见解。',
  features: () => ['登录后即可评论与留言', '同步你的创作足迹', '深色 / 浅色主题无缝切换'],
})
</script>

<template>
  <div class="auth-shell">
    <div class="auth-card-wrap">
      <div class="auth-brand-panel">
        <span class="auth-corner tl"></span>
        <span class="auth-corner tr"></span>
        <span class="auth-corner bl"></span>
        <span class="auth-corner br"></span>
        <div class="auth-brand-head">
          <img src="/favicon.svg" alt="logo" />
          <span class="auth-brand-name">VibePress</span>
        </div>
        <div class="auth-brand-body">
          <h2 class="auth-brand-title">{{ brandTitle }}</h2>
          <p class="auth-brand-desc">{{ brandDesc }}</p>
          <ul class="auth-brand-features">
            <li v-for="(f, i) in features" :key="i">
              <span class="check">✓</span>{{ f }}
            </li>
          </ul>
        </div>
        <div class="auth-brand-foot">© {{ new Date().getFullYear() }} VibePress · Powered by VibePress</div>
      </div>
      <div class="auth-form-panel">
        <span v-if="eyebrow" class="auth-eyebrow"><span class="dot"></span> {{ eyebrow }}</span>
        <h1 class="auth-title">{{ title }}</h1>
        <p v-if="subtitle" class="auth-subtitle">{{ subtitle }}</p>
        <slot />
      </div>
    </div>
  </div>
</template>