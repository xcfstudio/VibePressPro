<template>
  <div class="page-container">
    <el-card>
      <template #header>
        <div class="page-header">
          <h2>轮播图管理</h2>
          <el-button type="primary" @click="openBanner()">
            <el-icon><Plus /></el-icon>新增轮播图
          </el-button>
        </div>
      </template>

      <div v-loading="loading" class="banner-list">
        <div
          v-for="(b, idx) in banners"
          :key="b.id"
          class="banner-card"
          :class="{ 'is-dragging': draggingId === b.id, 'is-over': overId === b.id && draggingId !== b.id }"
          draggable="true"
          @dragstart="onDragStart($event, b)"
          @dragover.prevent="onDragOver(b)"
          @dragleave="onDragLeave"
          @drop.prevent="onDrop(b)"
          @dragend="onDragEnd"
        >
          <div class="drag-handle" title="拖拽排序">
            <el-icon><Rank /></el-icon>
          </div>
          <div class="banner-thumb-wrap">
            <el-image v-if="b.imageUrl" :src="b.imageUrl" fit="cover" class="banner-thumb" :preview-src-list="[b.imageUrl]" />
            <span v-else class="no-image">无图片</span>
          </div>
          <div class="banner-info">
            <div class="banner-title">{{ b.title || '（无标题）' }}</div>
            <div class="banner-desc">{{ b.description }}</div>
            <div v-if="b.linkUrl" class="banner-link">{{ b.linkUrl }}</div>
          </div>
          <div class="banner-meta">
            <el-tag :type="b.isActive ? 'success' : 'info'" effect="light">
              {{ b.isActive ? '启用' : '禁用' }}
            </el-tag>
          </div>
          <div class="banner-actions">
            <el-button link type="primary" @click="toggleActive(b)">{{ b.isActive ? '禁用' : '启用' }}</el-button>
            <el-button link type="primary" @click="openBanner(b)">编辑</el-button>
            <el-button link type="danger" @click="removeBanner(b)">删除</el-button>
          </div>
        </div>
      </div>

      <el-empty v-if="!loading && !banners.length" description="暂无轮播图，点击右上角新增" />
    </el-card>

    <el-dialog v-model="dialog" :title="editId ? '编辑轮播图' : '新增轮播图'" width="560px">
      <el-form label-position="top">
        <el-form-item label="图片">
          <div class="image-picker">
            <el-image v-if="form.imageUrl" :src="form.imageUrl" fit="cover" class="preview-large" />
            <div v-else class="preview-placeholder">未选择图片</div>
            <div class="image-actions">
              <el-button size="small" @click="openMediaPicker">从媒体库选择</el-button>
              <el-button size="small" @click="imageUrlDialog = true">填写图片链接</el-button>
            </div>
          </div>
        </el-form-item>
        <el-form-item label="标题">
          <el-input v-model="form.title" placeholder="可选，建议不超过 20 字" maxlength="200" show-word-limit />
        </el-form-item>
        <el-form-item label="描述">
          <el-input v-model="form.description" type="textarea" :rows="2" placeholder="可选，副标题/描述" maxlength="500" show-word-limit />
        </el-form-item>
        <el-form-item label="跳转链接">
          <el-input v-model="form.linkUrl" placeholder="可选，点击轮播图跳转的地址" />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="排序">
              <el-input-number v-model="form.sort" :min="0" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="启用">
              <el-switch v-model="form.isActive" active-text="启用" inactive-text="禁用" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="dialog = false">取消</el-button>
        <el-button type="primary" @click="saveBanner">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="imageUrlDialog" title="填写图片链接" width="420px">
      <el-input v-model="form.imageUrl" placeholder="https://..." />
      <template #footer>
        <el-button @click="imageUrlDialog = false">取消</el-button>
        <el-button type="primary" @click="imageUrlDialog = false">确定</el-button>
      </template>
    </el-dialog>

    <AssetPicker v-model="mediaPickerDialog" title="选择轮播图片" @pick="pickImage" />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Rank } from '@element-plus/icons-vue'
import { bannerApi } from '@/api'
import AssetPicker from '@/components/AssetPicker.vue'

interface Banner { id: number; title: string; description: string; imageUrl: string; linkUrl: string; sort: number; isActive: boolean }

const banners = ref<Banner[]>([])
const loading = ref(false)
const dialog = ref(false)
const editId = ref<number | null>(null)
const form = reactive<any>({ title: '', description: '', imageUrl: '', linkUrl: '', sort: 0, isActive: true })

const imageUrlDialog = ref(false)
const mediaPickerDialog = ref(false)

const draggingId = ref<number | null>(null)
const overId = ref<number | null>(null)
let dragTimer: any = null

async function load() {
  loading.value = true
  try {
    banners.value = await bannerApi.list() as any
  } finally {
    loading.value = false
  }
}
onMounted(load)

function openBanner(row?: Banner) {
  editId.value = row ? row.id : null
  Object.assign(form, row || { title: '', description: '', imageUrl: '', linkUrl: '', sort: banners.value.length, isActive: true })
  dialog.value = true
}

async function saveBanner() {
  if (!form.imageUrl.trim()) return ElMessage.warning('请选择或填写轮播图片')
  await bannerApi.save(form, editId.value ?? undefined)
  ElMessage.success('保存成功')
  dialog.value = false
  load()
}

async function toggleActive(row: Banner) {
  await bannerApi.save({ isActive: !row.isActive }, row.id)
  ElMessage.success(row.isActive ? '已禁用' : '已启用')
  load()
}

function removeBanner(row: Banner) {
  ElMessageBox.confirm(`确认删除轮播图「${row.title || '未命名'}」？`, '提示', { type: 'warning' })
    .then(async () => { await bannerApi.remove(row.id); ElMessage.success('删除成功'); load() })
    .catch(() => {})
}

function onDragStart(e: DragEvent, b: Banner) {
  draggingId.value = b.id
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(b.id))
  }
}

function onDragOver(b: Banner) {
  if (draggingId.value === null || draggingId.value === b.id) return
  if (dragTimer) { clearTimeout(dragTimer); dragTimer = null }
  overId.value = b.id
}

function onDragLeave() {
  if (dragTimer) clearTimeout(dragTimer)
  dragTimer = setTimeout(() => { overId.value = null }, 80)
}

async function onDrop(b: Banner) {
  if (draggingId.value === null || draggingId.value === b.id) { onDragEnd(); return }
  const list = [...banners.value]
  const fromIdx = list.findIndex((x) => x.id === draggingId.value)
  const toIdx = list.findIndex((x) => x.id === b.id)
  if (fromIdx < 0 || toIdx < 0) { onDragEnd(); return }
  const [moved] = list.splice(fromIdx, 1)
  list.splice(toIdx, 0, moved)
  const orders = list.map((x, i) => ({ id: x.id, sort: i }))
  banners.value = list.map((x, i) => ({ ...x, sort: i }))
  onDragEnd()
  try {
    await bannerApi.sort(orders)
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

function openMediaPicker() {
  mediaPickerDialog.value = true
}

function pickImage(a: any) {
  form.imageUrl = a.url
}
</script>

<style scoped>
.banner-list { display: flex; flex-direction: column; gap: 12px; }

.banner-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 16px;
  border: 1px solid #ebeef5;
  border-radius: 10px;
  background: #fff;
  transition: border-color .2s, box-shadow .2s, transform .15s;
  cursor: grab;
}
.banner-card:hover { border-color: #409eff66; box-shadow: 0 2px 12px rgba(0,0,0,.06); }
.banner-card:active { cursor: grabbing; }
.banner-card.is-dragging { opacity: .4; transform: scale(.98); }
.banner-card.is-over { border-color: #409eff; border-style: dashed; background: #ecf5ff; }

.drag-handle { color: #c0c4cc; font-size: 20px; cursor: grab; flex-shrink: 0; }
.drag-handle:hover { color: #409eff; }

.banner-thumb-wrap { flex-shrink: 0; }
.banner-thumb { width: 180px; height: 64px; border-radius: 6px; background: #f3f4f6; display: block; }
.no-image { color: #9ca3af; font-size: 13px; display: flex; align-items: center; justify-content: center; width: 180px; height: 64px; background: #f3f4f6; border-radius: 6px; }

.banner-info { flex: 1; min-width: 0; }
.banner-title { font-weight: 600; font-size: 15px; }
.banner-desc { color: #6b7280; font-size: 13px; margin-top: 2px; }
.banner-link { color: #6366f1; font-size: 12px; margin-top: 4px; word-break: break-all; }

.banner-meta { flex-shrink: 0; }
.banner-actions { flex-shrink: 0; display: flex; gap: 4px; }

.image-picker { display: flex; gap: 16px; align-items: center; }
.preview-large { width: 240px; height: 86px; border-radius: 8px; background: #f3f4f6; object-fit: cover; }
.preview-placeholder { width: 240px; height: 86px; border-radius: 8px; background: #f3f4f6; display: flex; align-items: center; justify-content: center; color: #9ca3af; font-size: 13px; }
.image-actions { display: flex; flex-direction: column; gap: 8px; }
</style>