<template>
  <div class="page-container">
    <div class="page-header">
      <h2>缓存管理</h2>
      <div class="header-actions">
        <el-button :icon="Refresh" @click="refresh" :loading="refreshing">刷新</el-button>
      </div>
    </div>

    <el-alert
      v-if="!status.connected"
      type="warning"
      :closable="false"
      show-icon
      style="margin-bottom: 16px"
      title="Redis 未启用或未连接，以下数据可能为空，管理操作暂不可用。"
    />

    <el-row :gutter="16" class="stat-row">
      <el-col :span="5">
        <el-card shadow="never">
          <div class="stat-label">连接状态</div>
          <div class="stat-value">
            <el-tag :type="status.connected ? 'success' : 'danger'" size="large">
              {{ status.connected ? '已连接' : (status.enabled ? '连接异常' : '未启用') }}
            </el-tag>
          </div>
        </el-card>
      </el-col>
      <el-col :span="5">
        <el-card shadow="never">
          <div class="stat-label">Redis 地址</div>
          <div class="stat-value mono">{{ status.url || '-' }}</div>
        </el-card>
      </el-col>
      <el-col :span="5">
        <el-card shadow="never">
          <div class="stat-label">Key 前缀</div>
          <div class="stat-value mono">{{ status.prefix || '-' }}</div>
        </el-card>
      </el-col>
      <el-col :span="5">
        <el-card shadow="never">
          <div class="stat-label">本项目 Key 总数</div>
          <div class="stat-value">{{ overview.totalKeys }}</div>
        </el-card>
      </el-col>
      <el-col :span="4">
        <el-card shadow="never">
          <div class="stat-label">Redis 内存占用</div>
          <div class="stat-value">{{ overview.memoryHuman || '-' }}</div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :span="10">
        <el-card shadow="never">
          <template #header>
            <div class="card-header-row">
              <span>命名空间（按前缀分组）</span>
            </div>
          </template>
          <el-table :data="overview.namespaces" empty-text="暂无缓存数据" size="small">
            <el-table-column label="命名空间" min-width="120">
              <template #default="{ row }"><span class="mono">{{ row.name }}:</span></template>
            </el-table-column>
            <el-table-column label="Key 数" width="90" align="right">
              <template #default="{ row }">{{ row.count }}</template>
            </el-table-column>
            <el-table-column label="占比" min-width="140">
              <template #default="{ row }">
                <el-progress :percentage="pct(row.count)" :show-text="false" :stroke-width="6" />
              </template>
            </el-table-column>
            <el-table-column label="操作" width="100" align="right">
              <template #default="{ row }">
                <el-button type="danger" link size="small" :disabled="!status.connected" @click="clearNamespace(row.name)">清空</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>

      <el-col :span="14">
        <el-card shadow="never">
          <template #header>
            <div class="card-header-row">
              <span>Key 浏览</span>
              <div class="card-header-actions">
                <el-input
                  v-model="filter"
                  placeholder="按前缀过滤，如 post:list"
                  clearable
                  style="width: 220px"
                  size="small"
                  @keyup.enter="onFilterChange"
                  @clear="onFilterChange"
                >
                  <template #append><el-button @click="onFilterChange">过滤</el-button></template>
                </el-input>
              </div>
            </div>
          </template>
          <el-table :data="keys" v-loading="keysLoading" empty-text="暂无 key，点击过滤或刷新" size="small" max-height="460">
            <el-table-column label="Key（已去前缀）" min-width="260">
              <template #default="{ row }"><span class="mono key-cell">{{ row.key }}</span></template>
            </el-table-column>
            <el-table-column label="TTL" width="100" align="right">
              <template #default="{ row }">
                <el-tag :type="row.ttl < 0 ? 'info' : ''" size="small">{{ fmtTtl(row.ttl) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="大小" width="100" align="right">
              <template #default="{ row }">{{ fmtSize(row.size) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="130" align="right" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openPreview(row.key)">预览</el-button>
                <el-button link type="danger" size="small" :disabled="!status.connected" @click="removeKey(row.key)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
          <div v-if="hasMore" class="load-more">
            <el-button :loading="keysLoading" @click="loadKeys(false)">加载更多</el-button>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-card shadow="never" class="danger-card">
      <template #header><span style="color: #f56c6c">危险操作</span></template>
      <div class="danger-desc">
        <p><b>清空全部缓存</b>：将删除前缀 <span class="mono">{{ status.prefix }}</span> 下的所有 key（不会影响其他项目）。操作后所有请求将瞬时回源数据库，可能造成短暂压力。</p>
        <el-button type="danger" :icon="Delete" :disabled="!status.connected" :loading="flushLoading" @click="flushAll">清空全部缓存</el-button>
      </div>
    </el-card>

    <el-dialog v-model="previewVisible" title="缓存值预览" width="680px" top="8vh">
      <div v-if="preview" class="preview-meta">
        <div><span class="meta-label">Key：</span><span class="mono">{{ preview.key }}</span></div>
        <div><span class="meta-label">TTL：</span>{{ fmtTtl(preview.ttl) }}　<span class="meta-label">大小：</span>{{ fmtSize(preview.size) }}</div>
        <el-alert v-if="preview.truncated" type="warning" :closable="false" show-icon style="margin-top:8px"
          title="值较大，已截断展示前 8KB，完整大小见上。" />
        <el-alert v-if="!preview.found" type="info" :closable="false" show-icon style="margin-top:8px" title="该 key 不存在（可能已过期或被删除）。" />
      </div>
      <pre v-if="preview && preview.value" class="preview-value">{{ prettyValue(preview.value) }}</pre>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Refresh, Delete } from '@element-plus/icons-vue'
import { cacheApi } from '@/api'

const refreshing = ref(false)
const flushLoading = ref(false)
const keysLoading = ref(false)

const status = reactive({ enabled: false, connected: false, url: '', prefix: '' })
const overview = reactive<{ totalKeys: number; memoryHuman: string; namespaces: Array<{ name: string; count: number }> }>({
  totalKeys: 0, memoryHuman: '', namespaces: [],
})
const keys = ref<Array<{ key: string; ttl: number; size: number }>>([])
const filter = ref('')
const cursor = ref('0')
const hasMore = ref(false)

const previewVisible = ref(false)
const preview = ref<{ key: string; found: boolean; value: string; ttl: number; size: number; truncated: boolean } | null>(null)

function pct(count: number) {
  if (!overview.totalKeys) return 0
  return Math.round((count / overview.totalKeys) * 100)
}

function fmtTtl(ttl: number) {
  if (ttl === -2) return '不存在'
  if (ttl === -1) return '永久'
  if (ttl < 60) return `${ttl}s`
  if (ttl < 3600) return `${Math.floor(ttl / 60)}m ${ttl % 60}s`
  const h = Math.floor(ttl / 3600)
  const m = Math.floor((ttl % 3600) / 60)
  return `${h}h ${m}m`
}

function fmtSize(n: number) {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / 1024 / 1024).toFixed(2)} MB`
}

function prettyValue(raw: string) {
  try {
    return JSON.stringify(JSON.parse(raw), null, 2)
  } catch {
    return raw
  }
}

async function refresh() {
  refreshing.value = true
  try {
    const [s, o]: any[] = await Promise.all([cacheApi.status(), cacheApi.overview()])
    Object.assign(status, s)
    overview.totalKeys = o.totalKeys
    overview.memoryHuman = o.memoryHuman
    overview.namespaces = o.namespaces || []
    cursor.value = '0'
    keys.value = []
    hasMore.value = false
    await loadKeys(true)
  } finally {
    refreshing.value = false
  }
}

async function loadKeys(reset: boolean) {
  if (reset) { cursor.value = '0'; keys.value = []; hasMore.value = false }
  keysLoading.value = true
  try {
    const res: any = await cacheApi.keys({ filter: filter.value, cursor: cursor.value, count: 100 })
    keys.value = reset ? res.keys : [...keys.value, ...res.keys]
    cursor.value = res.cursor
    hasMore.value = res.hasMore
  } finally {
    keysLoading.value = false
  }
}

function onFilterChange() {
  loadKeys(true)
}

async function openPreview(key: string) {
  try {
    const res: any = await cacheApi.preview(key)
    preview.value = res
    previewVisible.value = true
  } catch { /* 拦截器已提示 */ }
}

async function removeKey(key: string) {
  try {
    await ElMessageBox.confirm(`确认删除 key「${key}」？`, '提示', { type: 'warning' })
  } catch { return }
  try {
    await cacheApi.remove(key)
    ElMessage.success('已删除')
    refresh()
  } catch { /* ignore */ }
}

async function clearNamespace(ns: string) {
  try {
    await ElMessageBox.confirm(`确认清空命名空间「${ns}:」下的全部缓存？`, '提示', { type: 'warning' })
  } catch { return }
  try {
    const res: any = await cacheApi.removeNamespace(ns)
    ElMessage.success(`已清空，删除 ${res.deleted} 个 key`)
    refresh()
  } catch { /* ignore */ }
}

async function flushAll() {
  try {
    await ElMessageBox.prompt(
      `此操作将清空前缀「${status.prefix}」下的全部缓存，所有请求将瞬时回源数据库，可能造成压力。请输入「确认清空」继续：`,
      '危险操作',
      {
        confirmButtonText: '清空全部',
        cancelButtonText: '取消',
        type: 'error',
        inputPattern: /^确认清空$/,
        inputErrorMessage: '请输入「确认清空」',
      },
    )
  } catch { return }
  flushLoading.value = true
  try {
    const res: any = await cacheApi.flush()
    ElMessage.success(`已清空全部缓存，删除 ${res.deleted} 个 key`)
    refresh()
  } finally {
    flushLoading.value = false
  }
}

onMounted(() => { refresh() })
</script>

<style scoped>
.stat-row { margin-bottom: 16px; }
.stat-label { color: #909399; font-size: 13px; margin-bottom: 8px; }
.stat-value { font-size: 18px; font-weight: 600; color: #303133; word-break: break-all; }
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.key-cell { word-break: break-all; }
.load-more { text-align: center; padding: 12px 0 4px; }
.danger-card { margin-top: 16px; }
.danger-desc p { margin: 0 0 12px; color: #606266; font-size: 14px; }
.card-header-row { display: flex; align-items: center; justify-content: space-between; }
.card-header-actions { display: flex; gap: 8px; align-items: center; }
.preview-meta { font-size: 13px; color: #606266; margin-bottom: 12px; }
.preview-meta > div { margin-bottom: 4px; }
.meta-label { color: #909399; }
.preview-value {
  background: #f5f7fa; border: 1px solid #e4e7ed; border-radius: 4px;
  padding: 12px; max-height: 420px; overflow: auto; font-size: 12px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  white-space: pre-wrap; word-break: break-all; margin: 0;
}
</style>