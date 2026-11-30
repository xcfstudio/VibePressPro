<template>
  <div class="page-container">
    <div class="page-header">
      <h2>媒体资源</h2>
      <div class="page-header-actions">
        <el-input v-model="keywordInput" placeholder="搜索文件名" clearable style="width: 240px" @keyup.enter="onSearch" @clear="onSearch">
          <template #prefix><el-icon><Search /></el-icon></template>
        </el-input>
        <el-button type="primary" @click="uploader?.click()"><el-icon><Upload /></el-icon> 上传</el-button>
        <input ref="uploader" type="file" multiple accept="image/*,.pdf,.zip" style="display:none" @change="onUpload" />
      </div>
    </div>
    <el-card v-loading="loading">
      <div class="media-grid">
        <div v-for="a in list" :key="a.id" class="media-card">
          <img :src="a.url" :alt="a.originalName" loading="lazy" decoding="async" />
          <div class="media-info">
            <div class="media-name" :title="a.originalName">{{ a.originalName }}</div>
            <div class="media-meta">{{ (a.size/1024).toFixed(1) }} KB</div>
            <div class="media-actions">
              <el-button link type="primary" @click="copyUrl(a.url)">复制链接</el-button>
              <el-button link type="danger" @click="remove(a)">删除</el-button>
            </div>
          </div>
        </div>
      </div>
      <el-empty v-if="!list.length && !loading" description="暂无资源" />
      <div class="pagination-wrap"><el-pagination background layout="total, prev, pager, next" :total="total" :page-size="pageSize" v-model:current-page="page" @change="load" /></div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Upload, Search } from '@element-plus/icons-vue'
import { assetApi } from '@/api'

const list = ref<any[]>([]), total = ref(0), page = ref(1), loading = ref(false)
const pageSize = 24
const keyword = ref(''), keywordInput = ref('')
const uploader = ref<HTMLInputElement>()
let searchTimer: ReturnType<typeof setTimeout> | null = null
async function load() {
  loading.value = true
  try { const d: any = await assetApi.list({ page: page.value, pageSize, keyword: keyword.value || undefined }); list.value = d.list; total.value = d.total }
  finally { loading.value = false }
}
function onSearch() {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => { keyword.value = keywordInput.value.trim(); page.value = 1; load() }, 300)
}
onMounted(load)
async function onUpload(e: Event) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files || [])
  if (!files.length) return
  const fd = new FormData(); files.forEach(f => fd.append('files', f))
  loading.value = true
  try { await assetApi.upload(fd); ElMessage.success(`成功上传 ${files.length} 个文件`); load() }
  catch (err) { ElMessage.error('上传失败') }
  finally { loading.value = false; input.value = '' }
}
function copyUrl(url: string) {
  navigator.clipboard.writeText(url).then(() => ElMessage.success('链接已复制')).catch(() => ElMessage.info(url))
}
function remove(a: any) { ElMessageBox.confirm(`删除资源「${a.originalName}」？`,'提示',{type:'warning'}).then(async()=>{ await assetApi.remove(a.id); ElMessage.success('删除成功'); load() }).catch(()=>{}) }
</script>

<style scoped>
.page-header-actions { display: flex; align-items: center; gap: 12px; }
.media-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
.media-card { border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden; }
.media-card img { width: 100%; height: 150px; object-fit: cover; background: #f3f4f6; }
.media-info { padding: 10px; }
.media-name { font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.media-meta { color: #9ca3af; font-size: 12px; margin: 4px 0; }
.media-actions { display: flex; justify-content: space-between; }
</style>