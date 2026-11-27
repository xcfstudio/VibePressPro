<template>
  <div class="page-container">
    <div class="page-header"><h2>站点概览</h2></div>
    <el-row :gutter="16">
      <el-col :span="6" v-for="card in cards" :key="card.title">
        <el-card class="stat-card">
          <div class="stat-icon" :style="{ background: card.color }"><el-icon :size="24"><component :is="card.icon" /></el-icon></div>
          <div>
            <div class="stat-value">{{ card.value }}</div>
            <div class="stat-title">{{ card.title }}</div>
          </div>
        </el-card>
      </el-col>
    </el-row>
    <el-row :gutter="16" style="margin-top:16px">
      <el-col :span="16">
        <el-card>
          <template #header><span>快捷操作</span></template>
          <el-row :gutter="12">
            <el-col :span="8"><el-button class="quick-btn" type="primary" plain @click="$router.push('/post/edit')"><el-icon><Plus /></el-icon> 写文章</el-button></el-col>
            <el-col :span="8"><el-button class="quick-btn" plain @click="$router.push('/media')"><el-icon><Upload /></el-icon> 传媒体</el-button></el-col>
            <el-col :span="8"><el-button class="quick-btn" plain @click="$router.push('/setting')"><el-icon><Setting /></el-icon> 站点配置</el-button></el-col>
          </el-row>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card>
          <template #header><span>系统信息</span></template>
          <div class="info-row"><span>框架</span><b>NestJS + Vue3 + Nuxt3</b></div>
          <div class="info-row"><span>存储</span><b>PostgreSQL</b></div>
          <div class="info-row"><span>当前用户</span><b>{{ userStore.userInfo?.nickname || '-' }}</b></div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, markRaw } from 'vue'
import { Document, ChatDotRound, User, View, Plus, Upload, Setting } from '@element-plus/icons-vue'
import { statApi } from '@/api'
import { useUserStore } from '@/stores/user'

const userStore = useUserStore()
const cards = ref([
  { title: '文章总数', value: 0, icon: markRaw(Document), color: '#6366f1' },
  { title: '评论总数', value: 0, icon: markRaw(ChatDotRound), color: '#10b981' },
  { title: '用户总数', value: 0, icon: markRaw(User), color: '#f59e0b' },
  { title: '总访问量', value: 0, icon: markRaw(View), color: '#ef4444' },
])

onMounted(async () => {
  try {
    const data: any = await statApi.site()
    cards.value[0].value = data.totalPosts
    cards.value[1].value = data.totalComments
    cards.value[2].value = data.totalUsers
    cards.value[3].value = data.totalVisits
  } catch (e) { /* 忽略 */ }
})
</script>

<style scoped>
.stat-card :deep(.el-card__body) {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px;
}
.stat-icon {
  width: 56px;
  height: 56px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  flex-shrink: 0;
}
.stat-value {
  font-size: 26px;
  font-weight: 700;
  line-height: 1.2;
}
.stat-title {
  color: #9ca3af;
  font-size: 13px;
  margin-top: 4px;
}
.quick-btn { width: 100%; height: 48px; }
.info-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #f3f4f6; font-size: 14px; }
.info-row:last-child { border: none; }
.info-row span { color: #9ca3af; }
</style>