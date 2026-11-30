<template>
  <div class="page-container">
    <div class="page-header"><h2>数据统计</h2></div>
    <el-row :gutter="16">
      <el-col :span="6" v-for="c in cards" :key="c.title"><el-card class="stat-card"><div class="stat-value">{{ c.value }}</div><div class="stat-title">{{ c.title }}</div></el-card></el-col>
    </el-row>
    <el-card style="margin-top:16px">
      <template #header>
        <div class="log-header">
          <span>访问日志</span>
          <div class="log-actions">
            <el-button size="small" :loading="exporting" @click="exportLogs">导出 CSV</el-button>
            <el-button type="danger" size="small" @click="clearLogs">清空日志</el-button>
          </div>
        </div>
      </template>
      <el-table :data="logs">
        <el-table-column prop="path" label="路径" />
        <el-table-column prop="ip" label="IP" width="150" />
        <el-table-column prop="ua" label="UA" show-overflow-tooltip />
        <el-table-column label="时间" width="170"><template #default="{row}">{{ new Date(row.visitedAt).toLocaleString('zh-CN') }}</template></el-table-column>
      </el-table>
      <div class="pagination-wrap"><el-pagination background layout="total, prev, pager, next" :total="total" :page-size="pageSize" v-model:current-page="page" @change="loadLogs" /></div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { statApi } from '@/api'
const cards = ref<any[]>([
  { title:'文章总数', value:0 }, { title:'评论总数', value:0 }, { title:'用户总数', value:0 }, { title:'总访问', value:0 },
])
const logs = ref<any[]>([]), total = ref(0), page = ref(1)
const pageSize = 20
const exporting = ref(false)
async function load() {
  const d: any = await statApi.site()
  cards.value = [
    { title:'文章总数', value:d.totalPosts }, { title:'评论总数', value:d.totalComments },
    { title:'用户总数', value:d.totalUsers }, { title:'总访问', value:d.totalVisits },
  ]
}
async function loadLogs() { const d: any = await statApi.logs({ page: page.value, pageSize }); logs.value = d.list; total.value = d.total }
onMounted(() => { load(); loadLogs() })

async function exportLogs() {
  try {
    await ElMessageBox.confirm('将导出全部访问日志为 CSV 文件，确认继续？', '导出', { confirmButtonText: '导出', type: 'info' })
  } catch { return }
  exporting.value = true
  try {
    const blob = (await statApi.exportLogs()) as unknown as Blob
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    const d = new Date(), p = (n: number) => String(n).padStart(2, '0')
    a.download = `访问日志_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    ElMessage.success('导出成功')
  } catch {
    ElMessage.error('导出失败')
  } finally {
    exporting.value = false
  }
}

function clearLogs() {
  ElMessageBox.confirm('确认清空全部访问日志？此操作不可恢复。', '警告', { type: 'warning', confirmButtonText: '清空' })
    .then(async () => {
      const d: any = await statApi.clearLogs()
      ElMessage.success(`已清空 ${d.deleted || 0} 条日志`)
      page.value = 1
      loadLogs()
      load()
    })
    .catch(() => {})
}
</script>

<style scoped>
.stat-card { text-align: center; }
.stat-value { font-size: 28px; font-weight: 700; color: #6366f1; }
.stat-title { color: #9ca3af; font-size: 13px; margin-top: 4px; }
.log-header { display: flex; align-items: center; justify-content: space-between; }
.log-actions { display: flex; gap: 8px; }
</style>