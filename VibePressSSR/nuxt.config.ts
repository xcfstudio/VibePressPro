export default defineNuxtConfig({
  ssr: true,
  devtools: { enabled: false },
  css: ['~/assets/css/main.css'],
  runtimeConfig: {
    apiInternalUrl: process.env.API_INTERNAL_URL || 'http://127.0.0.1:3003/api/v1',
    public: {
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || 'http://localhost:3000',
      apiBaseUrl: process.env.NUXT_PUBLIC_API_BASE_URL || 'http://localhost:3003/api/v1',
    },
  },
  app: {
    head: {
      titleTemplate: '%s | VibePress',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
      script: [
        {
          innerHTML: `(function(){try{var s=localStorage.getItem('vibepress-theme')||document.documentElement.getAttribute('data-theme-default')||'system';var d=s==='system'?(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):s;document.documentElement.setAttribute('data-theme',d);}catch(e){document.documentElement.setAttribute('data-theme','light');}})();`,
          type: 'text/javascript',
          tagPriority: 'critical',
        },
      ],
    },
  },
  nitro: {
    // 内部服务调用超时
    experimental: { websocket: false },
    // 同源代理（方案 B）：浏览器端 /api/** 全部由 Nitro 转发到后端，
    // 访客端与 API 同域，无需 Nginx 也不存在跨域（含媒体 /api/v1/getasset/**）。
    // API_PROXY_TARGET 为后端根地址，构建期注入：
    //   docker-compose 部署 → http://server:3003
    //   裸机/本地开发        → http://127.0.0.1:3003
    routeRules: {
      '/api/**': { proxy: `${process.env.API_PROXY_TARGET || 'http://127.0.0.1:3003'}/api/**` },
    },
  },
})