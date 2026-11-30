<template>
  <div class="page-container">
    <div class="page-header"><h2>评论审核</h2></div>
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
          <el-table-column prop="authorName" label="作者" width="130" show-overflow-tooltip>
            <template #default="{ row }">{{ row.authorName || '匿名用户' }}</template>
          </el-table-column>
          <el-table-column prop="content" label="评论内容" min-width="280" show-overflow-tooltip />
          <el-table-column label="AI判定" width="110">
            <template #default="{ row }">
              <el-tag :type="row.aiStatus === 'rejected' ? 'danger' : 'warning'" size="small">
                {{ row.aiStatus === 'rejected' ? '已驳回' : '审核失败' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="reason" label="驳回原因" min-width="260" show-overflow-tooltip />
        </el-table>
        <div class="pagination-wrap"><el-pagination background layout="total, prev, pager, next" :total="logTotal" :page-size="pageSize" v-model:current-page="logPage" @change="loadLogs" /></div>
      </template>

      <!-- 评论列表 -->
      <template v-else>
        <el-table :data="list" v-loading="loading" stripe>
          <el-table-column prop="id" label="ID" width="70" />
          <el-table-column label="评论人" width="140"><template #default="{ row }">{{ row.user?.nickname || row.authorName }}</template></el-table-column>
          <el-table-column prop="content" label="内容" min-width="300" show-overflow-tooltip />
          <el-table-column label="状态" width="100"><template #default="{ row }"><el-tag :type="statusType(row.status)" size="small">{{ statusText(row.status) }}</el-tag></template></el-table-column>
          <el-table-column label="时间" width="160"><template #default="{ row }">{{ formatDate(row.createdAt) }}</template></el-table-column>
          <el-table-column label="操作" width="160">
            <template #default="{ row }">
              <template v-if="row.status === 'pending'">
                <el-button link type="success" @click="review(row,'approved')">通过</el-button>
                <el-button link type="warning" @click="review(row,'rejected')">驳回</el-button>
              </template>
              <el-button link type="danger" @click="remove(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
        <div class="pagination-wrap"><el-pagination background layout="total, prev, pager, next" :total="total" :page-size="pageSize" v-model:current-page="page" @change="load" /></div>
      </template>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { commentApi } from '@/api'

const activeTab = ref('pending')
const list = ref<any[]>([]), total = ref(0), page = ref(1), loading = ref(false)
const logList = ref<any[]>([]), logTotal = ref(0), logPage = ref(1), logLoading = ref(false)
const logStatus = ref('')
const pageSize = 20

function statusText(s: string) { return { pending:'待审核', approved:'已通过', rejected:'已驳回' }[s] || s }
function statusType(s: string): any { return { pending:'warning', approved:'success', rejected:'info' }[s] || 'info' }
function formatDate(v: string) { return v ? new Date(v).toLocaleString('zh-CN') : '-' }

async function load() {
  loading.value = true
  try { const d: any = await commentApi.adminList({ page: page.value, pageSize, status: activeTab.value || undefined }); list.value = d.list; total.value = d.total }
  finally { loading.value = false }
}

async function loadLogs() {
  logLoading.value = true
  try {
    const d: any = await commentApi.aiLogs({ page: logPage.value, pageSize, aiStatus: logStatus.value || undefined })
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

async function review(row: any, status: string) { await commentApi.review(row.id, status); ElMessage.success('操作成功'); load() }
function remove(row: any) { ElMessageBox.confirm('确认删除该评论？','提示',{type:'warning'}).then(async()=>{ await commentApi.remove(row.id); ElMessage.success('删除成功'); load() }).catch(()=>{}) }
function clearLogs() {
  ElMessageBox.confirm('确认清空全部评论 AI 审核日志？此操作不可恢复。', '警告', { type: 'warning', confirmButtonText: '清空' })
    .then(async () => {
      const d: any = await commentApi.clearLogs()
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