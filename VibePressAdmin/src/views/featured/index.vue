<template>
  <div class="page-container">
    <el-card>
      <template #header>
        <div class="page-header">
          <div>
            <h2>精选推荐</h2>
            <div class="page-sub">首页「编辑推荐」横滑区展示的内容，可拖拽排序，仅已发布文章会在前台显示</div>
          </div>
          <el-button type="primary" @click="openPicker">
            <el-icon><Plus /></el-icon>添加精选
          </el-button>
        </div>
      </template>

      <div v-loading="loading" class="featured-list">
        <div
          v-for="(f, idx) in list"
          :key="f.id"
          class="featured-card"
          :class="{ 'is-dragging': draggingId === f.id, 'is-over': overId === f.id && draggingId !== f.id }"
          draggable="true"
          @dragstart="onDragStart($event, f)"
          @dragover.prevent="onDragOver(f)"
          @dragleave="onDragLeave"
          @drop.prevent="onDrop(f)"
          @dragend="onDragEnd"
        >
          <div class="drag-handle" title="拖拽排序">
            <el-icon><Rank /></el-icon>
          </div>
          <div class="rank-badge">{{ idx + 1 }}</div>
          <div class="post-thumb-wrap">
            <el-image v-if="f.post?.cover" :src="f.post.cover" fit="cover" class="post-thumb" />
            <span v-else class="no-thumb">无封面</span>
          </div>
          <div class="post-info">
            <div class="post-title">
              {{ f.post?.title || `#${f.postId}（文章已删除）` }}
              <el-tag v-if="f.post?.status !== 'published'" size="small" type="warning" effect="light" style="margin-left:8px">
                {{ f.post?.status === 'draft' ? '草稿' : f.post?.status }}
              </el-tag>
            </div>
            <div class="post-meta">
              <span>ID: {{ f.postId }}</span>
              <span v-if="f.post">· {{ f.post.views }} 阅读</span>
              <span v-if="f.post?.publishedAt">· {{ formatDate(f.post.publishedAt) }}</span>
            </div>
            <div class="post-note" v-if="f.label || f.note">
              <el-tag v-if="f.label" size="small" effect="plain">{{ f.label }}</el-tag>
              <span v-if="f.note" class="note-text">{{ f.note }}</span>
            </div>
          </div>
          <div class="featured-actions">
            <el-button link type="primary" @click="openEdit(f)">编辑</el-button>
            <el-button link type="danger" @click="remove(f)">移除</el-button>
          </div>
        </div>
      </div>

      <el-empty v-if="!loading && !list.length" description="暂无精选内容，点击右上角添加" />
    </el-card>

    <!-- 文章选择器 -->
    <el-dialog v-model="pickerDialog" title="选择文章加入精选" width="720px" @opened="loadPosts">
      <div class="picker-toolbar">
        <el-input
          v-model="keyword"
          placeholder="搜索文章标题"
          clearable
          style="width: 260px"
          @keyup.enter="loadPosts(1)"
          @clear="loadPosts(1)"
        >
          <template #prefix><el-icon><Search /></el-icon></template>
        </el-input>
        <el-button type="primary" @click="loadPosts(1)">搜索</el-button>
      </div>
      <div v-loading="pickerLoading" class="picker-list">
        <div
          v-for="p in pickerPosts"
          :key="p.id"
          class="picker-item"
          :class="{ active: pickedId === p.id }"
          @click="pickedId = p.id"
        >
          <el-image v-if="p.cover?.url" :src="p.cover.thumbnails?.md ? p.cover.url + '?size=md' : p.cover.url" fit="cover" class="picker-thumb" />
          <div v-else class="picker-thumb ph">{{ (p.title || '?').charAt(0) }}</div>
          <div class="picker-info">
            <div class="picker-title">{{ p.title }}</div>
            <div class="picker-meta">
              {{ p.views }} 阅读 · {{ p.readingMinutes || 5 }} 分钟
              <template v-if="p.category"> · {{ p.category.name }}</template>
            </div>
          </div>
          <el-radio :model-value="pickedId" :label="p.id" style="margin-left: auto" />
        </div>
        <el-empty v-if="!pickerLoading && !pickerPosts.length" description="未找到文章" />
      </div>
      <div v-if="pickerTotal > pickerPageSize" class="picker-pager">
        <el-pagination
          layout="prev, pager, next"
          :total="pickerTotal"
          :page-size="pickerPageSize"
          :current-page="pickerPage"
          @current-change="loadPosts"
        />
      </div>
      <template #footer>
        <el-button @click="pickerDialog = false">取消</el-button>
        <el-button type="primary" :disabled="!pickedId" @click="confirmAdd">确认添加</el-button>
      </template>
    </el-dialog>

    <!-- 编辑标签/备注 -->
    <el-dialog v-model="editDialog" title="编辑精选信息" width="460px">
      <el-form label-position="top">
        <el-form-item label="角标文字（可选）">
          <el-input v-model="editForm.label" placeholder="如：重磅、必读、新品，留空则显示「精选 #序号」" maxlength="20" show-word-limit />
        </el-form-item>
        <el-form-item label="推荐语（可选）">
          <el-input v-model="editForm.note" type="textarea" :rows="3" placeholder="一句话推荐理由，留空则使用文章摘要" maxlength="200" show-word-limit />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editDialog = false">取消</el-button>
        <el-button type="primary" @click="saveEdit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Rank, Search } from '@element-plus/icons-vue'
import { featuredApi, postApi } from '@/api'

const list = ref<any[]>([])
const loading = ref(false)

const pickerDialog = ref(false)
const pickerLoading = ref(false)
const pickerPosts = ref<any[]>([])
const pickerPage = ref(1)
const pickerPageSize = 10
const pickerTotal = ref(0)
const keyword = ref('')
const pickedId = ref<number | null>(null)
const pickedPost = ref<any>(null)

const editDialog = ref(false)
const editingId = ref<number | null>(null)
const editForm = ref({ label: '', note: '' })

const draggingId = ref<number | null>(null)
const overId = ref<number | null>(null)
let dragTimer: any = null

async function load() {
  loading.value = true
  try {
    list.value = await featuredApi.adminList() as any
  } finally {
    loading.value = false
  }
}
onMounted(load)

function formatDate(d: string) {
  if (!d) return ''
  const dt = new Date(d)
  if (isNaN(dt.getTime())) return ''
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

function openPicker() {
  pickedId.value = null
  pickedPost.value = null
  keyword.value = ''
  pickerPage.value = 1
  pickerDialog.value = true
}

async function loadPosts(page = 1) {
  pickerPage.value = page
  pickerLoading.value = true
  try {
    const data: any = await postApi.list({ keyword: keyword.value, page, pageSize: pickerPageSize, sort: 'latest' })
    pickerPosts.value = data?.list || []
    pickerTotal.value = data?.total || 0
  } catch {
    ElMessage.error('加载文章失败')
  } finally {
    pickerLoading.value = false
  }
}

async function confirmAdd() {
  if (!pickedId.value) return
  const post = pickerPosts.value.find((p) => p.id === pickedId.value)
  pickedPost.value = post || null
  // 直接打开编辑角标/备注，确认后添加
  editingId.value = null
  editForm.value = { label: '', note: '' }
  editDialog.value = true
}

async function saveEdit() {
  if (editingId.value !== null) {
    await featuredApi.update(editingId.value, { label: editForm.value.label, note: editForm.value.note })
    ElMessage.success('已更新')
  } else {
    if (!pickedId.value) return
    await featuredApi.add({ postId: pickedId.value, label: editForm.value.label, note: editForm.value.note })
    ElMessage.success('已添加到精选')
    pickerDialog.value = false
  }
  editDialog.value = false
  load()
}

function openEdit(f: any) {
  editingId.value = f.id
  editForm.value = { label: f.label || '', note: f.note || '' }
  editDialog.value = true
}

function remove(f: any) {
  ElMessageBox.confirm(`确认将「${f.post?.title || '#' + f.postId}」移出精选？`, '提示', { type: 'warning' })
    .then(async () => { await featuredApi.remove(f.id); ElMessage.success('已移除'); load() })
    .catch(() => {})
}

function onDragStart(e: DragEvent, f: any) {
  draggingId.value = f.id
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(f.id))
  }
}
function onDragOver(f: any) {
  if (draggingId.value === null || draggingId.value === f.id) return
  if (dragTimer) { clearTimeout(dragTimer); dragTimer = null }
  overId.value = f.id
}
function onDragLeave() {
  if (dragTimer) clearTimeout(dragTimer)
  dragTimer = setTimeout(() => { overId.value = null }, 80)
}
async function onDrop(f: any) {
  if (draggingId.value === null || draggingId.value === f.id) { onDragEnd(); return }
  const arr = [...list.value]
  const fromIdx = arr.findIndex((x) => x.id === draggingId.value)
  const toIdx = arr.findIndex((x) => x.id === f.id)
  if (fromIdx < 0 || toIdx < 0) { onDragEnd(); return }
  const [moved] = arr.splice(fromIdx, 1)
  arr.splice(toIdx, 0, moved)
  list.value = arr
  const ids = arr.map((x) => x.id)
  onDragEnd()
  try {
    await featuredApi.sort(ids)
    ElMessage.success('排序已更新')
  } catch {
    ElMessage.error('排序更新失败')
    load()
  }
}
function onDragEnd() {
  draggingId.value = null
  overId.value = null
  if (dragTimer) { clearTimeout(dragTimer); dragTimer = null }
}
</script>

<style scoped>
.page-sub { color: #9ca3af; font-size: 12px; margin-top: 4px; }
.featured-list { display: flex; flex-direction: column; gap: 10px; }
.featured-card {
  display: flex; align-items: center; gap: 14px;
  padding: 12px 14px; border: 1px solid #ebeef5; border-radius: 10px; background: #fff;
  transition: border-color .2s, box-shadow .2s, transform .15s; cursor: grab;
}
.featured-card:hover { border-color: #6366f166; box-shadow: 0 2px 12px rgba(0,0,0,.06); }
.featured-card:active { cursor: grabbing; }
.featured-card.is-dragging { opacity: .4; transform: scale(.98); }
.featured-card.is-over { border-color: #6366f1; border-style: dashed; background: #eef2ff; }
.drag-handle { color: #c0c4cc; font-size: 18px; cursor: grab; flex-shrink: 0; }
.drag-handle:hover { color: #6366f1; }
.rank-badge {
  flex-shrink: 0; width: 26px; height: 26px; border-radius: 8px;
  background: linear-gradient(135deg, #667eea, #764ba2); color: #fff;
  display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 700;
}
.post-thumb-wrap { flex-shrink: 0; }
.post-thumb { width: 96px; height: 60px; border-radius: 6px; background: #f3f4f6; display: block; }
.no-thumb { display: flex; align-items: center; justify-content: center; width: 96px; height: 60px; background: #f3f4f6; border-radius: 6px; color: #9ca3af; font-size: 12px; }
.post-info { flex: 1; min-width: 0; }
.post-title { font-weight: 600; font-size: 15px; }
.post-meta { color: #9ca3af; font-size: 12px; margin-top: 3px; }
.post-note { margin-top: 6px; display: flex; align-items: center; gap: 8px; }
.note-text { color: #6b7280; font-size: 13px; }
.featured-actions { flex-shrink: 0; display: flex; gap: 4px; }

.picker-toolbar { display: flex; gap: 10px; margin-bottom: 14px; }
.picker-list { display: flex; flex-direction: column; gap: 8px; max-height: 460px; overflow-y: auto; }
.picker-item {
  display: flex; align-items: center; gap: 12px; padding: 10px;
  border: 1px solid #ebeef5; border-radius: 8px; cursor: pointer; transition: all .15s;
}
.picker-item:hover { border-color: #c7d2fe; background: #fafbff; }
.picker-item.active { border-color: #6366f1; background: #eef2ff; }
.picker-thumb { width: 56px; height: 40px; border-radius: 6px; object-fit: cover; background: #f3f4f6; flex-shrink: 0; }
.picker-thumb.ph { display: flex; align-items: center; justify-content: center; color: #fff; background: linear-gradient(135deg, #667eea, #764ba2); font-weight: 700; }
.picker-info { min-width: 0; }
.picker-title { font-size: 14px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.picker-meta { color: #9ca3af; font-size: 12px; margin-top: 2px; }
.picker-pager { margin-top: 14px; display: flex; justify-content: center; }
</style>