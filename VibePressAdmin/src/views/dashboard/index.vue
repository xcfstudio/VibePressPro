<template>
  <div class="page-container">
    <!-- <div class="page-header"><h2>站点概览</h2></div> -->

    <el-row :gutter="16" class="dash-equal-row">
      <el-col :span="6" v-for="card in cards" :key="card.title">
        <el-card class="stat-card" shadow="hover">
          <div class="stat-icon" :style="{ background: card.color }"><el-icon :size="24"><component :is="card.icon" /></el-icon></div>
          <div class="stat-meta">
            <div class="stat-value">{{ card.value }}</div>
            <div class="stat-title">{{ card.title }}</div>
            <div v-if="card.sub" class="stat-sub">{{ card.sub }}</div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="dash-equal-row" style="margin-top:16px">
      <el-col :span="16">
        <el-card class="trend-card">
          <template #header>
            <div class="card-head">
              <span class="card-title">访问趋势</span>
              <el-radio-group v-model="trendDays" size="small" @change="loadTrend">
                <el-radio-button :label="7">近 7 天</el-radio-button>
                <el-radio-button :label="30">近 30 天</el-radio-button>
              </el-radio-group>
            </div>
          </template>
          <TrendChart :data="trend" />
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card>
          <template #header>
            <div class="card-head">
              <span class="card-title">最近文章</span>
              <el-button link type="primary" @click="$router.push('/post')">更多</el-button>
            </div>
          </template>
          <div v-if="recentPosts.length" class="feed-list">
            <div v-for="p in recentPosts" :key="p.id" class="feed-item" @click="$router.push(`/post/edit/${p.id}`)">
              <div class="feed-main">
                <span class="feed-title">{{ p.title }}</span>
                <el-tag size="small" :type="postStatusType(p.status)" effect="plain">{{ postStatusText(p.status) }}</el-tag>
              </div>
              <span class="feed-time">{{ formatTime(p.updatedAt) }}</span>
            </div>
          </div>
          <el-empty v-else description="暂无文章" :image-size="60" />
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="dash-equal-row" style="margin-top:16px">
      <el-col :span="8">
        <el-card>
          <template #header>
            <div class="card-head">
              <span class="card-title">待审核评论</span>
              <el-badge v-if="pendingComments > 0" :value="pendingComments" class="feed-badge" />
              <el-button link type="primary" @click="$router.push('/comment')">更多</el-button>
            </div>
          </template>
          <div v-if="pendingList.length" class="feed-list">
            <div v-for="c in pendingList" :key="c.id" class="feed-item" @click="$router.push('/comment')">
              <div class="feed-main">
                <span class="feed-author">{{ c.authorName || '匿名' }}</span>
                <span class="feed-content">{{ c.content }}</span>
              </div>
              <span class="feed-time">{{ formatTime(c.createdAt) }}</span>
            </div>
          </div>
          <div v-else class="feed-empty">暂无待审核评论</div>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card>
          <template #header><span class="card-title">快捷操作</span></template>
          <el-row :gutter="12">
            <el-col :span="12"><el-button class="quick-btn" type="primary" plain @click="$router.push('/post/edit')"><el-icon><Plus /></el-icon> 写文章</el-button></el-col>
            <el-col :span="12"><el-button class="quick-btn" plain @click="$router.push('/media')"><el-icon><Upload /></el-icon> 传媒体</el-button></el-col>
            <el-col :span="12" style="margin-top:12px"><el-button class="quick-btn" plain @click="$router.push('/comment')"><el-icon><ChatDotRound /></el-icon> 评论管理</el-button></el-col>
            <el-col :span="12" style="margin-top:12px"><el-button class="quick-btn" plain @click="$router.push('/setting')"><el-icon><Setting /></el-icon> 站点配置</el-button></el-col>
          </el-row>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card>
          <template #header><span class="card-title">系统信息</span></template>
          <div class="info-row"><span>当前用户</span><b>{{ userStore.userInfo?.nickname || '-' }}</b></div>
          <div class="info-row"><span>当前时间</span><b>{{ nowText }}</b></div>
          <div class="info-row"><span>运行时长</span><b>{{ uptimeText }}</b></div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, markRaw } from 'vue'
import { Document, ChatDotRound, User, View, Plus, Upload, Setting } from '@element-plus/icons-vue'
import { statApi, postApi, commentApi } from '@/api'
import { useUserStore } from '@/stores/user'
import TrendChart from '@/components/TrendChart.vue'

const userStore = useUserStore()
const cards = ref([
  { title: '文章总数', value: 0, icon: markRaw(Document), color: '#6366f1', sub: '' },
  { title: '评论总数', value: 0, icon: markRaw(ChatDotRound), color: '#10b981', sub: '' },
  { title: '用户总数', value: 0, icon: markRaw(User), color: '#f59e0b', sub: '' },
  { title: '总访问量', value: 0, icon: markRaw(View), color: '#ef4444', sub: '' },
])
const trend = ref<{ date: string; pv: number; uv: number }[]>([])
const trendDays = ref(7)
const recentPosts = ref<any[]>([])
const pendingList = ref<any[]>([])
const pendingComments = ref(0)
const nowText = ref('')
const uptimeSeconds = ref<number | null>(null)
const uptimeText = computed(() => {
  const s = uptimeSeconds.value
  if (s == null) return '-'
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  const parts: string[] = []
  if (d > 0) parts.push(`${d} 天`)
  if (h > 0) parts.push(`${h} 时`)
  parts.push(`${m} 分`)
  return parts.join(' ')
})
let timer: ReturnType<typeof setInterval> | null = null

function loadOverview() {
  statApi.site().then((data: any) => {
    cards.value[0].value = data.totalPosts
    cards.value[0].sub = `已发布 ${data.publishedPosts ?? 0} · 草稿 ${data.draftPosts ?? 0}`
    cards.value[1].value = data.totalComments
    cards.value[1].sub = `待审核 ${data.pendingComments ?? 0} · 今日 +${data.todayComments ?? 0}`
    cards.value[2].value = data.totalUsers
    cards.value[3].value = data.totalVisits
    cards.value[3].sub = `今日 +${data.todayVisits ?? 0}`
    pendingComments.value = data.pendingComments ?? 0
    if (typeof data.uptime === 'number') uptimeSeconds.value = data.uptime
  }).catch(() => { /* 忽略 */ })
}

function loadTrend() {
  statApi.trend(trendDays.value).then((data: any) => {
    trend.value = data?.list || []
  }).catch(() => { trend.value = [] })
}

function loadRecent() {
  Promise.all([
    postApi.own({ page: 1, pageSize: 8, sort: 'updated', order: 'desc' }),
    commentApi.adminList({ page: 1, pageSize: 5, status: 'pending' }),
  ]).then(([posts, comments]: any) => {
    recentPosts.value = posts?.list || []
    pendingList.value = comments?.list || []
  }).catch(() => { /* 忽略 */ })
}

function tickTime() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  nowText.value = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
  if (uptimeSeconds.value != null) uptimeSeconds.value += 30
}

const POST_STATUS: Record<string, { text: string; type: string }> = {
  published: { text: '已发布', type: 'success' },
  draft: { text: '草稿', type: 'info' },
  scheduled: { text: '定时', type: 'warning' },
  archived: { text: '归档', type: '' },
}
function postStatusType(s: string) { return POST_STATUS[s]?.type || 'info' }
function postStatusText(s: string) { return POST_STATUS[s]?.text || s }
function formatTime(t: any) {
  if (!t) return '-'
  const d = new Date(t)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

onMounted(() => {
  loadOverview()
  loadTrend()
  loadRecent()
  tickTime()
  timer = setInterval(tickTime, 30000)
})
onBeforeUnmount(() => { if (timer) clearInterval(timer) })
</script>

<style scoped>
.stat-card :deep(.el-card__body) {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px;
}
.stat-card { transition: transform .2s ease, box-shadow .2s ease; }
.stat-card:hover { transform: translateY(-2px); }
.stat-icon {
  width: 56px; height: 56px; border-radius: 12px;
  display: flex; align-items: center; justify-content: center;
  color: #fff; flex-shrink: 0;
}
.stat-meta { min-width: 0; }
.stat-value { font-size: 26px; font-weight: 700; line-height: 1.2; font-variant-numeric: tabular-nums; }
.stat-title { color: #9ca3af; font-size: 13px; margin-top: 4px; }
.stat-sub { color: #6b7280; font-size: 12px; margin-top: 2px; font-variant-numeric: tabular-nums; }

.card-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.card-head .card-title { font-weight: 600; }
.feed-badge { margin-left: auto; margin-right: 4px; }

.feed-list { display: flex; flex-direction: column; }
.feed-item {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 9px 0; border-bottom: 1px solid #f3f4f6; cursor: pointer;
}
.feed-item:last-child { border-bottom: none; }
.feed-item:hover .feed-title { color: #6366f1; }
.feed-main { display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1; }
.feed-title {
  flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font-size: 14px; color: #374151; transition: color .15s;
}
.feed-author { font-size: 13px; color: #6366f1; font-weight: 600; flex-shrink: 0; }
.feed-content {
  flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font-size: 13px; color: #6b7280;
}
.feed-time { font-size: 12px; color: #9ca3af; flex-shrink: 0; font-variant-numeric: tabular-nums; }
.feed-empty { text-align: center; color: #9ca3af; font-size: 13px; padding: 24px 0; }

.quick-btn { width: 100%; height: 44px; }
.info-row { display: flex; justify-content: space-between; padding: 9px 0; border-bottom: 1px solid #f3f4f6; font-size: 14px; }
.info-row:last-child { border: none; }
.info-row span { color: #9ca3af; }
.info-row b { color: #374151; font-weight: 600; font-variant-numeric: tabular-nums; }

.dash-equal-row { align-items: stretch; }
.dash-equal-row :deep(.el-col) { display: flex; }
.dash-equal-row :deep(.el-card) { height: 100%; width: 100%; }
</style>