<template>
  <el-dialog
    :model-value="modelValue"
    :title="title"
    width="820px"
    @update:model-value="(v: boolean) => emit('update:modelValue', v)"
  >
    <div class="asset-picker-toolbar">
      <el-input
        v-model="keywordInput"
        placeholder="搜索图片文件名"
        clearable
        style="width: 240px"
        @keyup.enter="onSearch"
        @clear="onSearch"
      >
        <template #prefix><el-icon><Search /></el-icon></template>
      </el-input>
      <div class="asset-picker-actions">
        <el-button v-if="showUpload" type="primary" size="small" @click="uploader?.click()">
          <el-icon><Upload /></el-icon> 上传图片
        </el-button>
        <el-tooltip :content="pasteTip" placement="top">
          <el-button v-if="showPaste" size="small" @click="pasteFromClipboard">
            <el-icon><DocumentCopy /></el-icon> 粘贴
          </el-button>
        </el-tooltip>
        <input ref="uploader" type="file" :accept="accept" multiple style="display: none" @change="onUpload" />
      </div>
    </div>

    <div v-if="showPaste" class="asset-picker-hint">
      提示：可按 <kbd>Ctrl</kbd>+<kbd>V</kbd> 直接粘贴剪贴板图片
    </div>

    <div v-loading="loading" class="asset-picker-grid">
      <div
        v-for="a in list"
        :key="a.id"
        class="asset-picker-item"
        :class="{ selected: selectedId != null && a.id === selectedId }"
        @click="onPick(a)"
      >
        <img :src="thumbUrl(a)" :alt="a.originalName" loading="lazy" />
        <div class="asset-picker-name" :title="a.originalName">{{ a.originalName }}</div>
      </div>
    </div>

    <el-empty
      v-if="!list.length && !loading"
      :description="keyword ? '没有匹配的图片' : '暂无资源，请上传图片'"
    />

    <template #footer>
      <div class="asset-picker-footer">
        <el-pagination
          v-if="total > 0"
          background
          layout="total, prev, pager, next"
          :total="total"
          :page-size="pageSize"
          v-model:current-page="page"
          @current-change="load"
        />
        <el-button @click="emit('update:modelValue', false)">关闭</el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, watch, computed, onMounted, onBeforeUnmount } from 'vue'
import { ElMessage } from 'element-plus'
import { Search, Upload, DocumentCopy } from '@element-plus/icons-vue'
import { assetApi } from '@/api'

const props = withDefaults(defineProps<{
  modelValue: boolean
  title?: string
  pageSize?: number
  selectedId?: number | null
  accept?: string
  showUpload?: boolean
  showPaste?: boolean
}>(), {
  title: '选择图片',
  pageSize: 24,
  selectedId: null,
  accept: 'image/*',
  showUpload: true,
  showPaste: true,
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  pick: [asset: any]
}>()

const list = ref<any[]>([])
const total = ref(0)
const page = ref(1)
const keyword = ref('')
const keywordInput = ref('')
const loading = ref(false)
const uploader = ref<HTMLInputElement>()
let searchTimer: ReturnType<typeof setTimeout> | null = null

function thumbUrl(a: any) {
  if (!a) return ''
  if (a.uuid) return `/api/v1/getasset/${a.uuid}?size=sm`
  return a.url || ''
}

async function load() {
  loading.value = true
  try {
    const data: any = await assetApi.list({
      page: page.value,
      pageSize: props.pageSize,
      type: 'image',
      keyword: keyword.value || undefined,
    })
    list.value = data.list || []
    total.value = data.total || 0
  } catch {
    ElMessage.error('加载媒体失败')
  } finally {
    loading.value = false
  }
}

function onSearch() {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    keyword.value = keywordInput.value.trim()
    page.value = 1
    load()
  }, 300)
}

function onPick(a: any) {
  emit('pick', a)
  emit('update:modelValue', false)
}

watch(() => props.modelValue, (v) => {
  if (v) {
    page.value = 1
    keyword.value = ''
    keywordInput.value = ''
    load()
  } else {
    list.value = []
    total.value = 0
  }
})

const canReadClipboard = !!(
  typeof window !== 'undefined' &&
  window.isSecureContext &&
  (navigator as any).clipboard &&
  typeof (navigator as any).clipboard.read === 'function'
)
const pasteTip = computed(() =>
  canReadClipboard ? '点击读取剪贴板图片，或直接按 Ctrl+V' : '当前环境需按 Ctrl+V 粘贴图片'
)

function extractClipboardImages(e: ClipboardEvent): File[] {
  const cd = e.clipboardData
  if (!cd) return []
  const files: File[] = []
  for (const f of Array.from(cd.files || [])) {
    if (f.type.startsWith('image/')) files.push(f)
  }
  if (!files.length && cd.items) {
    for (const it of Array.from(cd.items)) {
      if (it.kind === 'file' && it.type.startsWith('image/')) {
        const f = it.getAsFile()
        if (f) files.push(f)
      }
    }
  }
  return files
}

function onPaste(e: ClipboardEvent) {
  if (!props.modelValue) return
  const images = extractClipboardImages(e)
  if (!images.length) return
  e.preventDefault()
  uploadFiles(images)
}

onMounted(() => window.addEventListener('paste', onPaste))
onBeforeUnmount(() => window.removeEventListener('paste', onPaste))

async function onUpload(e: Event) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files || [])
  if (!files.length) return
  await uploadFiles(files)
  input.value = ''
}

async function pasteFromClipboard() {
  if (!canReadClipboard) {
    ElMessage.info('当前环境不支持直接读取剪贴板，请按 Ctrl+V 粘贴图片')
    return
  }
  try {
    const items = await navigator.clipboard.read()
    const imageItem = items.find((item) => item.types.some((t) => t.startsWith('image/')))
    if (!imageItem) {
      ElMessage.warning('剪贴板中没有图片')
      return
    }
    const imageType = imageItem.types.find((t) => t.startsWith('image/'))!
    const blob = await imageItem.getType(imageType)
    const ext = imageType.split('/')[1]?.split('+')[0] || 'png'
    const file = new File([blob], `clipboard-${Date.now()}.${ext}`, { type: imageType })
    await uploadFiles([file])
  } catch {
    ElMessage.warning('无法读取剪贴板，请检查浏览器权限，或改用 Ctrl+V 粘贴')
  }
}

async function uploadFiles(files: File[]) {
  if (!files.length) return
  const fd = new FormData()
  files.forEach((f) => fd.append('files', f))
  loading.value = true
  try {
    const uploaded: any = await assetApi.upload(fd)
    ElMessage.success(`成功上传 ${files.length} 个文件`)
    page.value = 1
    await load()
    const arr = Array.isArray(uploaded) ? uploaded : [uploaded]
    if (arr.length === 1 && arr[0]?.id) {
      const hit = list.value.find((x) => x.id === arr[0].id)
      if (hit) onPick(hit)
    }
  } catch {
    ElMessage.error('上传失败')
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.asset-picker-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  gap: 12px;
}
.asset-picker-actions { display: flex; gap: 8px; }
.asset-picker-hint {
  font-size: 12px;
  color: #9ca3af;
  margin: -4px 0 10px;
}
.asset-picker-hint kbd {
  display: inline-block;
  padding: 0 5px;
  font-size: 11px;
  line-height: 18px;
  background: #f3f4f6;
  border: 1px solid #d1d5db;
  border-bottom-width: 2px;
  border-radius: 4px;
  color: #4b5563;
  font-family: inherit;
  margin: 0 1px;
}
.asset-picker-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
  gap: 12px;
  max-height: 440px;
  overflow-y: auto;
  min-height: 120px;
}
.asset-picker-item {
  cursor: pointer;
  border: 2px solid transparent;
  border-radius: 8px;
  overflow: hidden;
  background: #f3f4f6;
  transition: border-color 0.15s;
}
.asset-picker-item:hover { border-color: #6366f1; }
.asset-picker-item.selected { border-color: #6366f1; box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.25); }
.asset-picker-item img { width: 100%; height: 100px; object-fit: cover; display: block; }
.asset-picker-name {
  font-size: 12px;
  padding: 6px 8px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  background: #fff;
}
.asset-picker-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
</style>