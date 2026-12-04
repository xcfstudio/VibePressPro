<template>
  <div class="page-container">
    <div class="page-header">
      <h2>文章管理</h2>
      <el-button type="primary" @click="$router.push('/post/edit')"><el-icon><Plus /></el-icon> 新建文章</el-button>
    </div>
    <el-card>
      <el-form :inline="true" :model="query">
        <el-form-item><el-input v-model="query.keyword" placeholder="标题关键词" clearable style="width:200px" @keyup.enter="onSearch" @clear="onSearch" /></el-form-item>
        <el-form-item>
          <el-select v-model="query.categoryId" placeholder="全部分类" clearable style="width:160px">
            <el-option v-for="c in categories" :key="c.id" :label="c.name" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-select v-model="query.sort" placeholder="排序" style="width:140px" @change="onSearch">
            <el-option label="更新时间" value="updated" />
            <el-option label="发布时间" value="published" />
            <el-option label="阅读量" value="views" />
            <el-option label="置顶优先" value="top" />
            <el-option label="创建时间" value="created" />
            <el-option label="ID" value="id" />
            <el-option label="标题" value="title" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-radio-group v-model="query.order" @change="onSearch">
            <el-radio-button label="desc">降序</el-radio-button>
            <el-radio-button label="asc">升序</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item><el-button type="primary" @click="onSearch">搜索</el-button></el-form-item>
      </el-form>
      <el-table :data="list" v-loading="loading" stripe :key="`${query.sort}-${query.order}`" :default-sort="{ prop: tableSortProp, order: tableSortOrder }" @sort-change="onTableSortChange">
        <el-table-column prop="id" label="ID" width="70" sortable="custom" />
        <el-table-column prop="title" label="标题" min-width="240" sortable="custom">
          <template #default="{ row }">
            <span class="clickable" @click="edit(row)">{{ row.title }}</span>
            <el-tag v-if="row.isTop" size="small" type="danger" style="margin-left:6px">置顶</el-tag>
            <el-tag v-if="row.visibility !== 'public'" size="small" type="warning" style="margin-left:6px">{{ row.visibility }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="category.name" label="分类" width="120" />
        <el-table-column label="标签" width="160">
          <template #default="{ row }">
            <el-tag v-for="t in row.tags" :key="t.id" size="small" style="margin:2px">{{ t.name }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }"><el-tag :type="statusType(row.status)" size="small">{{ statusText(row.status) }}</el-tag></template>
        </el-table-column>
        <el-table-column prop="views" label="阅读" width="80" sortable="custom" />
        <el-table-column prop="publishedAt" label="发布时间" width="160" sortable="custom">
          <template #default="{ row }">{{ formatDate(row.publishedAt || row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="edit(row)">编辑</el-button>
            <el-button link :type="row.isTop ? 'warning' : 'primary'" @click="toggleTop(row)">{{ row.isTop ? '取消置顶' : '置顶' }}</el-button>
            <el-button link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="pagination-wrap">
        <el-pagination background layout="total, sizes, prev, pager, next" :total="total" v-model:current-page="query.page" v-model:page-size="query.pageSize" :page-sizes="[10,20,50]" @change="load" />
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { postApi, taxonomyApi } from '@/api'

const router = useRouter()
const list = ref<any[]>([])
const categories = ref<any[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ page: 1, pageSize: 10, keyword: '', categoryId: null, sort: 'updated', order: 'desc' })

const SORT_TO_PROP: Record<string, string> = { updated: 'updatedAt', published: 'publishedAt', created: 'createdAt', views: 'views', id: 'id', title: 'title' }
const PROP_TO_SORT: Record<string, string> = { updatedAt: 'updated', publishedAt: 'published', createdAt: 'created', views: 'views', id: 'id', title: 'title' }
const tableSortProp = computed(() => SORT_TO_PROP[query.sort] || '')
const tableSortOrder = computed(() => (query.order === 'asc' ? 'ascending' : 'descending'))

function onSearch() { query.page = 1; load() }
function onTableSortChange({ prop, order }: { prop: string; order: string | null }) {
  if (!prop) return
  if (order === null) { query.sort = 'updated'; query.order = 'desc' }
  else {
    query.sort = PROP_TO_SORT[prop] || 'updated'
    query.order = order === 'ascending' ? 'asc' : 'desc'
  }
  query.page = 1; load()
}

function statusText(s: string) { return { draft: '草稿', published: '已发布', scheduled: '定时', archived: '归档' }[s] || s }
function statusType(s: string): any { return { draft: 'info', published: 'success', scheduled: 'warning', archived: 'info' }[s] || 'info' }
function formatDate(v: string) { return v ? new Date(v).toLocaleString('zh-CN') : '-' }

async function load() {
  loading.value = true
  try {
    const data: any = await postApi.own({ ...query })
    list.value = data.list
    total.value = data.total
  } finally { loading.value = false }
}

onMounted(async () => {
  load()
  try {
    const cats: any = await taxonomyApi.categories()
    const flatten = (arr: any[]): any[] => arr.flatMap((c) => [c, ...flatten(c.children || [])])
    categories.value = flatten(cats)
  } catch (e) { /* 忽略 */ }
})

function edit(row: any) { router.push(`/post/edit/${row.id}`) }
async function toggleTop(row: any) {
  await postApi.top(row.id, !row.isTop)
  ElMessage.success('操作成功')
  load()
}
function remove(row: any) {
  ElMessageBox.confirm(`确认删除文章「${row.title}」？`, '提示', { type: 'warning' }).then(async () => {
    await postApi.remove(row.id)
    ElMessage.success('删除成功')
    load()
  }).catch(() => {})
}
</script>