<template>
  <div class="page-container">
    <div class="page-header">
      <h2>留言管理</h2>
      <div v-if="activeTab !== 'ai-log'" class="header-actions">
        <el-button v-if="selectedIds.length" type="success" size="small" @click="batchReview('approved')">批量通过</el-button>
        <el-button v-if="selectedIds.length" type="warning" size="small" @click="batchReview('rejected')">批量驳回</el-button>
      </div>
    </div>
    <el-card>
      <el-tabs v-model="activeTab" @tab-change="onTabChange">
        <el-tab-pane label="待审核" name="pending" />
        <el-tab-pane label="已通过" name="approved" />
        <el-tab-pane label="已驳回" name="rejected" />
        <el-tab-pane label="全部" name="" />
        <el-tab-pane label="AI审核日志" name="ai-log" />
      </el-tabs>

      <!-- AI 审核日志 -->
      <template v-if="activeTab === 'ai-log'">
        <div class="log-filter">
          <el-radio-group v-model="logStatus" size="small" @change="loadLogs">
            <el-radio-button label="">全部</el-radio-button>
            <el-radio-button label="rejected">已驳回</el-radio-button>
            <el-radio-button label="failed">审核失败</el-radio-button>
          </el-radio-group>
          <el-button type="danger" size="small" @click="clearLogs">清空日志</el-button>
        </div>
        <el-table :data="logList" v-loading="logLoading" stripe>
          <el-table-column label="时间" width="170"><template #default="{ row }">{{ formatDate(row.createdAt) }}</template></el-table-column>
          <el-table-column prop="authorName" label="用户名" width="130" show-overflow-tooltip>
            <template #default="{ row }">{{ row.authorName || '匿名用户' }}</template>
          </el-table-column>
          <el-table-column prop="content" label="留言内容" min-width="280" show-overflow-tooltip />
          <el-table-column label="AI判定" width="110">
            <template #default="{ row }">
              <el-tag :type="row.aiStatus === 'rejected' ? 'danger' : 'warning'" size="small">
                {{ row.aiStatus === 'rejected' ? '已驳回' : '审核失败' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="reason" label="驳回原因" min-width="260" show-overflow-tooltip />
        </el-table>
        <div class="pagination-wrap">
          <el-pagination background layout="total, prev, pager, next" :total="logTotal" :page-size="pageSize" v-model:current-page="logPage" @change="loadLogs" />
        </div>
      </template>

      <!-- 留言列表 -->
      <template v-else>
        <el-table :data="list" v-loading="loading" stripe @selection-change="onSelectionChange">
          <el-table-column type="selection" width="50" />
          <el-table-column prop="id" label="ID" width="70" />
          <el-table-column label="用户名" width="130">
            <template #default="{ row }">{{ row.authorName || '匿名用户' }}</template>
          </el-table-column>
          <el-table-column label="邮箱" width="180">
            <template #default="{ row }">{{ row.authorEmail || '-' }}</template>
          </el-table-column>
          <el-table-column prop="content" label="内容" min-width="280" show-overflow-tooltip />
          <el-table-column label="状态" width="100">
            <template #default="{ row }">
              <el-tag :type="statusType(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="时间" width="170">
            <template #default="{ row }">{{ formatDate(row.createdAt) }}</template>
          </el-table-column>
          <el-table-column label="操作" width="180" fixed="right">
            <template #default="{ row }">
              <template v-if="row.status === 'pending'">
                <el-button link type="success" @click="review(row, 'approved')">通过</el-button>
                <el-button link type="warning" @click="review(row, 'rejected')">驳回</el-button>
              </template>
              <el-button link type="danger" @click="remove(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
        <div class="pagination-wrap">
          <el-pagination background layout="total, prev, pager, next" :total="total" :page-size="pageSize" v-model:current-page="page" @change="load" />
        </div>
      </template>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { messageApi } from '@/api'

const activeTab = ref('pending')
const list = ref<any[]>([])
const total = ref(0)
const page = ref(1)
const loading = ref(false)
const selectedIds = ref<number[]>([])
const logList = ref<any[]>([])
const logTotal = ref(0)
const logPage = ref(1)
const logLoading = ref(false)
const logStatus = ref('')
const pageSize = 20

function statusText(s: string) { return { pending: '待审核', approved: '已通过', rejected: '已驳回' }[s] || s }
function statusType(s: string): any { return { pending: 'warning', approved: 'success', rejected: 'info' }[s] || 'info' }
function formatDate(v: string) { return v ? new Date(v).toLocaleString('zh-CN') : '-' }

function onSelectionChange(rows: any[]) {
  selectedIds.value = rows.map((r) => r.id)
}

async function load() {
  loading.value = true
  selectedIds.value = []
  try {
    const d: any = await messageApi.list({ page: page.value, pageSize, status: activeTab.value || undefined })
    list.value = d.list
    total.value = d.total
  } finally {
    loading.value = false
  }
}

async function loadLogs() {
  logLoading.value = true
  try {
    const d: any = await messageApi.aiLogs({ page: logPage.value, pageSize, aiStatus: logStatus.value || undefined })
    logList.value = d.list; logTotal.value = d.total
  } finally { logLoading.value = false }
}

function onTabChange(v: string) {
  if (v === 'ai-log') {
    if (!logList.value.length) loadLogs()
  } else {
    page.value = 1
    load()
  }
}
onMounted(load)

async function review(row: any, status: string) {
  await messageApi.review(row.id, status)
  ElMessage.success('操作成功')
  load()
}

async function batchReview(status: string) {
  if (!selectedIds.value.length) return
  try {
    await ElMessageBox.confirm(`确认${status === 'approved' ? '通过' : '驳回'}选中的 ${selectedIds.value.length} 条留言？`, '提示', { type: 'info' })
    await messageApi.batchReview(selectedIds.value, status)
    ElMessage.success('批量操作成功')
    load()
  } catch { /* cancelled */ }
}

function remove(row: any) {
  ElMessageBox.confirm('确认删除该留言？', '提示', { type: 'warning' })
    .then(async () => { await messageApi.remove(row.id); ElMessage.success('删除成功'); load() })
    .catch(() => {})
}

function clearLogs() {
  ElMessageBox.confirm('确认清空全部留言 AI 审核日志？此操作不可恢复。', '警告', { type: 'warning', confirmButtonText: '清空' })
    .then(async () => {
      const d: any = await messageApi.clearLogs()
      ElMessage.success(`已清空 ${d.deleted || 0} 条日志`)
      logPage.value = 1
      loadLogs()
    })
    .catch(() => {})
}
</script>

<style scoped>
.log-filter {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}
</style>