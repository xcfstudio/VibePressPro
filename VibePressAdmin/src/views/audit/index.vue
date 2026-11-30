<template>
  <div class="page-container">
    <div class="page-header"><h2>运维与审计</h2></div>
    <el-row :gutter="16">
      <el-col :span="8">
        <el-card>
          <template #header>
            <div class="card-header-row">
              <span>敏感词管理</span>
              <div class="card-header-actions">
                <el-button size="small" @click="exportWords">导出 JSON</el-button>
                <el-button size="small" @click="fileInput?.click()">导入 JSON</el-button>
                <input ref="fileInput" type="file" accept=".json,application/json" style="display:none" @change="importWords" />
              </div>
            </div>
          </template>
          <div class="word-toolbar">
            <el-input v-model="searchKeyword" placeholder="搜索敏感词" clearable style="width:200px" @keyup.enter="searchWords" @clear="searchWords">
              <template #append><el-button @click="searchWords">搜索</el-button></template>
            </el-input>
            <el-input v-model="newWord" placeholder="输入敏感词" style="width:220px" @keyup.enter="addWord">
              <template #append><el-button type="primary" @click="addWord">添加</el-button></template>
            </el-input>
          </div>
          <el-table :data="words" style="width:100%" empty-text="暂无敏感词">
            <el-table-column type="index" label="#" width="60" :index="(i: number) => (wordPage - 1) * wordPageSize + i + 1" />
            <el-table-column prop="word" label="敏感词" />
            <el-table-column prop="level" label="级别" width="100">
              <template #default="{ row }">
                <el-tag :type="row.level === 1 ? 'danger' : row.level === 2 ? 'warning' : 'info'" size="small">
                  {{ row.level === 1 ? '高危' : row.level === 2 ? '中危' : '低危' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="90">
              <template #default="{ row }">
                <el-button type="danger" link size="small" @click="removeWord(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
          <div class="pagination-wrap">
            <el-pagination
              background
              layout="total, prev, pager, next"
              :total="wordTotal"
              :page-size="wordPageSize"
              v-model:current-page="wordPage"
              @change="loadWords"
            />
          </div>
        </el-card>
      </el-col>
      <el-col :span="16">
        <el-card>
          <template #header>操作审计日志</template>
          <el-table :data="logs" empty-text="暂无审计日志，执行任意写操作后将自动记录">
            <el-table-column label="操作人" width="120"><template #default="{row}">{{ row.operatorName }}</template></el-table-column>
            <el-table-column prop="action" label="动作" />
            <el-table-column prop="target" label="对象" />
            <el-table-column label="详情" width="90">
              <template #default="{row}">
                <el-button link type="primary" size="small" :disabled="!hasDetail(row)" @click="showDetail(row)">查看</el-button>
              </template>
            </el-table-column>
            <el-table-column prop="ip" label="IP" width="140" />
            <el-table-column label="时间" width="170"><template #default="{row}">{{ new Date(row.createdAt).toLocaleString('zh-CN') }}</template></el-table-column>
          </el-table>
          <el-dialog v-model="detailVisible" title="操作详情" width="640px">
            <pre class="detail-pre">{{ detailText }}</pre>
          </el-dialog>
          <div class="pagination-wrap"><el-pagination background layout="total, prev, pager, next" :total="total" :page-size="pageSize" v-model:current-page="page" @change="loadLogs" /></div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { miscApi } from '@/api'
const logs = ref<any[]>([]), total = ref(0), page = ref(1)
const pageSize = 20
const words = ref<any[]>([]), wordTotal = ref(0), wordPage = ref(1), wordPageSize = 10
const newWord = ref(''), searchKeyword = ref('')
const fileInput = ref<HTMLInputElement>()
const detailVisible = ref(false)
const detailRow = ref<any>(null)
function hasDetail(row: any) { return !!(row.detail && typeof row.detail === 'object' && Object.keys(row.detail).length) }
function showDetail(row: any) { detailRow.value = row; detailVisible.value = true }
const detailText = computed(() => detailRow.value ? JSON.stringify(detailRow.value.detail, null, 2) : '')
async function loadLogs() { const d: any = await miscApi.auditLogs({ page: page.value, pageSize }); logs.value = d.list; total.value = d.total }
async function loadWords() {
  const d: any = await miscApi.sensitive({ page: wordPage.value, pageSize: wordPageSize, keyword: searchKeyword.value })
  words.value = d.list; wordTotal.value = d.total
}
function searchWords() { wordPage.value = 1; loadWords() }
onMounted(() => { loadLogs(); loadWords() })

async function addWord() { if (!newWord.value.trim()) return; await miscApi.addSensitive(newWord.value.trim()); newWord.value=''; ElMessage.success('已添加'); loadWords() }
async function removeWord(w: any) { await miscApi.removeSensitive(w.id); if (words.value.length === 1 && wordPage.value > 1) wordPage.value--; loadWords() }

async function exportWords() {
  const d: any = await miscApi.sensitive({ page: 1, pageSize: 99999 })
  const data = (d.list || []).map((w: any) => ({ word: w.word, level: w.level ?? 1 }))
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `sensitive-words-${new Date().toISOString().slice(0, 10)}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
  ElMessage.success(`已导出 ${data.length} 条敏感词`)
}

async function importWords(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    const text = await file.text()
    const data = JSON.parse(text)
    if (!Array.isArray(data)) throw new Error('格式错误：JSON 顶层必须是数组')
    const list: { word: string; level: number }[] = data
      .map((item: any) => {
        if (typeof item === 'string') return { word: item.trim(), level: 1 }
        if (item && typeof item.word === 'string') return { word: item.word.trim(), level: item.level ?? 1 }
        return null
      })
      .filter((x: any): x is { word: string; level: number } => !!x && x.word.length > 0)
    if (!list.length) throw new Error('未发现有效的敏感词')
    const allRes: any = await miscApi.sensitive({ page: 1, pageSize: 99999 })
    const existing = new Set((allRes.list || []).map((w: any) => w.word))
    const toAdd = list.filter((x) => !existing.has(x.word))
    const deduped = toAdd.filter((x, i) => toAdd.findIndex((y) => y.word === x.word) === i)
    if (!deduped.length) {
      ElMessage.info('导入的敏感词均已存在，无需添加')
      input.value = ''
      return
    }
    await ElMessageBox.confirm(
      `即将导入 ${deduped.length} 条新敏感词（共解析 ${list.length} 条，跳过重复 ${list.length - deduped.length} 条），是否继续？`,
      '导入确认',
      { type: 'info' }
    )
    const res: any = await miscApi.batchAddSensitive(deduped)
    await loadWords()
    const added = res?.added ?? 0
    const skipped = res?.skipped ?? 0
    ElMessage.success(`导入完成：成功 ${added} 条${skipped ? `，跳过 ${skipped} 条（已存在）` : ''}`)
  } catch (err: any) {
    ElMessage.error(err?.message || '导入失败：JSON 文件格式错误')
  } finally {
    input.value = ''
  }
}
</script>

<style scoped>
.card-header-row { display: flex; align-items: center; justify-content: space-between; }
.card-header-actions { display: flex; gap: 8px; }
.word-toolbar { display: flex; gap: 10px; margin-bottom: 12px; }
.pagination-wrap { margin-top: 14px; display: flex; justify-content: flex-end; }
.detail-pre { background: #f5f7fa; padding: 12px; border-radius: 4px; max-height: 420px; overflow: auto; font-size: 12px; line-height: 1.6; white-space: pre-wrap; word-break: break-all; }
</style>