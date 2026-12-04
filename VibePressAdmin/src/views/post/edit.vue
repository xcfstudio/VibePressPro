<template>
  <div class="page-container">
    <div class="page-header">
      <h2>{{ isEdit ? '编辑文章' : '新建文章' }}</h2>
      <div>
        <el-button @click="$router.back()">返回</el-button>
        <el-button type="primary" :loading="saving" @click="save(false)">保存草稿</el-button>
        <el-button type="success" :loading="saving" @click="save(true)">{{ isEdit ? '更新发布' : '发布' }}</el-button>
      </div>
    </div>
    <el-row :gutter="16">
      <el-col :span="18">
        <el-card class="editor-card">
          <el-input v-model="form.title" class="title-input" placeholder="请输入文章标题" maxlength="200" />
          <div class="editor-toolbar" ref="outerToolbarRef">
            <el-radio-group v-model="editorMode" size="small" @change="onSwitchMode">
              <el-radio-button label="rich">经典</el-radio-button>
              <el-radio-button label="md">Markdown</el-radio-button>
            </el-radio-group>
            <div class="editor-ai">
              <el-button size="small" type="primary" plain @click="openWrite">AI 写作</el-button>
              <el-button size="small" plain :disabled="!hasContent" @click="openPolish">AI 润色</el-button>
            </div>
          </div>
          <RichEditor v-if="editorMode === 'rich'" v-model="form.contentHtml" />
          <el-input
            v-else
            v-model="contentMd"
            type="textarea"
            class="md-editor"
            :autosize="{ minRows: 20, maxRows: 40 }"
            placeholder="在此输入 Markdown 正文，支持标准 Markdown 语法..."
          />
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card class="post-setting-card">
          <template #header>发布设置</template>
          <el-form label-position="top" size="small">
            <el-form-item label="Slug（URL 标识）">
              <el-input v-model="form.slug" placeholder="留空自动生成" />
            </el-form-item>
            <el-form-item label="摘要">
              <div class="ai-field">
                <el-input v-model="form.summary" type="textarea" :rows="3" maxlength="500" placeholder="留空自动截取" />
                <el-button size="small" :loading="aiBusy.summary" @click="genSummary">AI 生成</el-button>
              </div>
            </el-form-item>
            <el-form-item label="分类">
              <el-select v-model="form.categoryId" clearable placeholder="选择分类" style="width:100%">
                <el-option v-for="c in flatCategories" :key="c.id" :label="c.name" :value="c.id" />
              </el-select>
            </el-form-item>
            <el-form-item label="标签">
              <el-select v-model="form.tags" multiple filterable allow-create default-first-option placeholder="输入并回车创建" style="width:100%">
                <el-option v-for="t in allTags" :key="t.id" :label="t.name" :value="t.name" />
              </el-select>
            </el-form-item>
            <el-form-item label="封面图">
              <el-button @click="coverDialog = true">选择封面</el-button>
              <div v-if="form.coverAssetId" class="cover-preview">
                <img :src="coverUrl" alt="封面" />
              </div>
            </el-form-item>
            <el-form-item label="可见性">
              <el-select v-model="form.visibility" style="width:100%">
                <el-option label="公开" value="public" />
                <el-option label="私密（登录可见）" value="private" />
                <el-option label="密码访问" value="password" />
              </el-select>
            </el-form-item>
            <el-form-item v-if="form.visibility === 'password'" label="访问密码">
              <el-input v-model="form.password" type="password" placeholder="请输入访问密码" />
            </el-form-item>
            <el-form-item label="允许评论">
              <el-switch v-model="form.allowComment" />
            </el-form-item>
            <el-form-item label="定时发布">
              <el-date-picker v-model="publishDate" type="datetime" placeholder="选择发布时间" style="width:100%" format="YYYY-MM-DD HH:mm" value-format="YYYY-MM-DDTHH:mm:ss" />
            </el-form-item>
            <el-form-item label="SEO 标题">
              <div class="ai-field">
                <el-input v-model="form.seoTitle" />
                <div class="ai-field-btns">
                  <el-button size="small" @click="form.seoTitle = form.title">使用主标题</el-button>
                  <el-button size="small" :loading="aiBusy.seoTitle" @click="genSeo('title')">AI 生成</el-button>
                </div>
              </div>
            </el-form-item>
            <el-form-item label="SEO 描述">
              <div class="ai-field">
                <el-input v-model="form.seoDescription" type="textarea" :rows="2" />
                <div class="ai-field-btns">
                  <el-button size="small" @click="form.seoDescription = form.summary">使用摘要</el-button>
                  <el-button size="small" :loading="aiBusy.seoDescription" @click="genSeo('description')">AI 生成</el-button>
                </div>
              </div>
            </el-form-item>
          </el-form>
        </el-card>
      </el-col>
    </el-row>

    <AssetPicker v-model="coverDialog" title="选择封面" :selected-id="form.coverAssetId" @pick="pickCover" />

    <el-dialog v-model="writeDialog" title="AI 写作" width="760px" @close="abortStream">
      <el-input
        v-model="writePrompt"
        type="textarea"
        :rows="3"
        placeholder="告诉 AI 你想写什么，例如：写一篇关于 NestJS 拦截器的入门教程，包含示例代码"
        :disabled="writeStreaming"
      />
      <div class="stream-actions">
        <el-button type="primary" :loading="writeStreaming" :disabled="!writePrompt.trim()" @click="runWrite">
          {{ writeStreaming ? '生成中...' : '开始生成' }}
        </el-button>
        <el-button v-if="writeStreaming" @click="abortStream">停止</el-button>
        <span class="stream-tip">内容以 Markdown 流式输出，完成后可手动应用到编辑器。</span>
      </div>
      <div v-if="writeThinking" class="ai-think-block">
        <div class="ai-think-head" @click="writeThinkingCollapsed = !writeThinkingCollapsed">
          <span class="ai-think-title">
            <span class="ai-think-dot" :class="{ active: writeThinkingActive }"></span>
            推理过程{{ writeThinkingActive ? '（思考中…）' : '（已完成）' }}
          </span>
          <span class="ai-think-toggle">{{ writeThinkingCollapsed ? '展开' : '折叠' }}</span>
        </div>
        <pre v-show="!writeThinkingCollapsed" class="ai-think-content">{{ writeThinking }}</pre>
      </div>
      <el-input v-model="writeOutput" type="textarea" :rows="14" readonly class="stream-output" placeholder="AI 生成的 Markdown 将显示在这里..." />
      <template #footer>
        <el-button @click="writeDialog = false">取消</el-button>
        <el-button type="success" :disabled="!writeOutput" @click="applyWrite">应用到编辑器</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="polishDialog" title="AI 润色" width="760px" @close="abortStream">
      <el-input
        v-model="polishInstruction"
        type="textarea"
        :rows="2"
        placeholder="额外要求（可选），例如：语气更正式一些、压缩篇幅、保留所有代码块"
        :disabled="polishStreaming"
      />
      <div class="stream-actions">
        <el-button type="primary" :loading="polishStreaming" :disabled="!hasContent" @click="runPolish">
          {{ polishStreaming ? '润色中...' : '开始润色' }}
        </el-button>
        <el-button v-if="polishStreaming" @click="abortStream">停止</el-button>
        <span class="stream-tip">将润色编辑器中的当前内容，结果以 Markdown 流式输出。</span>
      </div>
      <div v-if="polishThinking" class="ai-think-block">
        <div class="ai-think-head" @click="polishThinkingCollapsed = !polishThinkingCollapsed">
          <span class="ai-think-title">
            <span class="ai-think-dot" :class="{ active: polishThinkingActive }"></span>
            推理过程{{ polishThinkingActive ? '（思考中…）' : '（已完成）' }}
          </span>
          <span class="ai-think-toggle">{{ polishThinkingCollapsed ? '展开' : '折叠' }}</span>
        </div>
        <pre v-show="!polishThinkingCollapsed" class="ai-think-content">{{ polishThinking }}</pre>
      </div>
      <el-input v-model="polishOutput" type="textarea" :rows="14" readonly class="stream-output" placeholder="润色后的 Markdown 将显示在这里..." />
      <template #footer>
        <el-button @click="polishDialog = false">取消</el-button>
        <el-button type="success" :disabled="!polishOutput" @click="applyPolish">应用到编辑器</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import RichEditor from '@/components/RichEditor.vue'
import AssetPicker from '@/components/AssetPicker.vue'
import { postApi, taxonomyApi, aiApi } from '@/api'
import { streamSSE } from '@/utils/sse'

const route = useRoute()
const router = useRouter()
const id = computed(() => route.params.id ? Number(route.params.id) : null)
const isEdit = computed(() => !!id.value)
const saving = ref(false)
const flatCategories = ref<any[]>([])
const allTags = ref<any[]>([])
const coverDialog = ref(false)
const coverAsset = ref<any>(null)
const publishDate = ref<string | null>(null)

const editorMode = ref<'rich' | 'md'>('rich')
const contentMd = ref('')
const hasContent = computed(() => editorMode.value === 'rich' ? !!form.contentHtml : !!contentMd.value.trim())

const aiBusy = reactive({ summary: false, seoTitle: false, seoDescription: false })

const writeDialog = ref(false)
const writePrompt = ref('')
const writeOutput = ref('')
const writeStreaming = ref(false)
const writeThinking = ref('')
const writeThinkingActive = ref(false)
const writeThinkingCollapsed = ref(false)
let writeAbort: AbortController | null = null

const polishDialog = ref(false)
const polishInstruction = ref('')
const polishOutput = ref('')
const polishStreaming = ref(false)
const polishThinking = ref('')
const polishThinkingActive = ref(false)
const polishThinkingCollapsed = ref(false)
let polishAbort: AbortController | null = null

const form = reactive<any>({
  title: '', slug: '', summary: '', contentHtml: '', categoryId: null,
  tags: [], coverAssetId: null, visibility: 'public', password: '',
  allowComment: true, seoTitle: '', seoDescription: '',
})
const coverUrl = computed(() => coverAsset.value?.url || '')

async function loadData() {
  const cats: any = await taxonomyApi.categories()
  const flatten = (arr: any[]): any[] => arr.flatMap((c) => [c, ...flatten(c.children || [])])
  flatCategories.value = flatten(cats)
  allTags.value = await taxonomyApi.tags() as any
  if (isEdit.value) {
    const data: any = await postApi.get(id.value!)
    Object.assign(form, {
      title: data.title, slug: data.slug, summary: data.summary, contentHtml: data.contentHtml,
      categoryId: data.categoryId, tags: (data.tags || []).map((t: any) => t.name),
      coverAssetId: data.coverAssetId, visibility: data.visibility, allowComment: data.allowComment,
      seoTitle: data.seoTitle, seoDescription: data.seoDescription,
    })
    contentMd.value = data.contentMd || ''
    if (!contentMd.value && data.contentHtml) {
      try { const r: any = await postApi.convert({ html: data.contentHtml }); contentMd.value = r.md || '' } catch { /* ignore */ }
    }
    if (data.cover) {
      coverAsset.value = data.cover
    }
    if (data.status === 'scheduled' && data.publishedAt) publishDate.value = data.publishedAt.slice(0, 19)
  }
}

onMounted(() => loadData().catch((e) => ElMessage.error('加载数据失败')))

const outerToolbarRef = ref<HTMLElement | null>(null)
let outerToolbarRO: ResizeObserver | null = null
let scrollEl: HTMLElement | null = null
let rafId: number | null = null

function findScrollParent(el: HTMLElement): HTMLElement {
  let p: HTMLElement | null = el.parentElement
  while (p) {
    const { overflowY } = getComputedStyle(p)
    if (overflowY === 'auto' || overflowY === 'scroll') return p
    p = p.parentElement
  }
  return document.documentElement
}
function onScroll() {
  if (rafId != null) return
  rafId = requestAnimationFrame(() => {
    rafId = null
    const el = outerToolbarRef.value
    if (!el || !scrollEl) return
    const top = parseFloat(getComputedStyle(el).top) || 0
    const relTop = el.getBoundingClientRect().top - scrollEl.getBoundingClientRect().top
    el.classList.toggle('is-stuck', relTop <= top + 1)
  })
}

onMounted(() => {
  const el = outerToolbarRef.value
  if (!el) return
  const sync = () => {
    const host = el.parentElement
    if (host) host.style.setProperty('--vp-outer-toolbar-h', el.offsetHeight + 'px')
  }
  sync()
  outerToolbarRO = new ResizeObserver(sync)
  outerToolbarRO.observe(el)
  scrollEl = findScrollParent(el)
  scrollEl.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll)
  onScroll()
})
onBeforeUnmount(() => {
  outerToolbarRO?.disconnect()
  scrollEl?.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onScroll)
  if (rafId != null) cancelAnimationFrame(rafId)
})

function pickCover(a: any) {
  form.coverAssetId = a.id
  coverAsset.value = a
}

async function onSwitchMode(mode: 'rich' | 'md') {
  try {
    if (mode === 'md') {
      const r: any = await postApi.convert({ html: form.contentHtml })
      contentMd.value = r.md || ''
    } else {
      const r: any = await postApi.convert({ md: contentMd.value })
      form.contentHtml = r.html || ''
    }
  } catch {
    ElMessage.error('内容格式转换失败')
  }
}

async function currentHtmlForAi(): Promise<string> {
  if (editorMode.value === 'rich') return form.contentHtml
  const r: any = await postApi.convert({ md: contentMd.value })
  return r.html || ''
}

async function genSummary() {
  aiBusy.summary = true
  try {
    const html = await currentHtmlForAi()
    const r: any = await aiApi.summary({ title: form.title, contentHtml: html })
    form.summary = r.summary
  } catch (e: any) {
    ElMessage.error(e?.msg || '生成失败')
  } finally { aiBusy.summary = false }
}

async function genSeo(scene: 'title' | 'description') {
  const key = scene === 'title' ? 'seoTitle' : 'seoDescription'
  aiBusy[key] = true
  try {
    const html = await currentHtmlForAi()
    const r: any = await aiApi.seo({ scene, title: form.title, contentHtml: html })
    if (scene === 'title') form.seoTitle = r.text
    else form.seoDescription = r.text
  } catch (e: any) {
    ElMessage.error(e?.msg || '生成失败')
  } finally { aiBusy[key] = false }
}

function abortStream() {
  writeAbort?.abort(); writeAbort = null; writeStreaming.value = false
  polishAbort?.abort(); polishAbort = null; polishStreaming.value = false
}

function resetWriteThinking() {
  writeThinking.value = ''
  writeThinkingActive.value = false
  writeThinkingCollapsed.value = false
}
function openWrite() { writeOutput.value = ''; resetWriteThinking(); writeDialog.value = true }
async function runWrite() {
  writeOutput.value = ''
  resetWriteThinking()
  writeStreaming.value = true
  writeAbort = new AbortController()
  let contentStarted = false
  try {
    await streamSSE('/ai/write', { prompt: writePrompt.value }, (t) => {
      writeOutput.value += t
      if (!contentStarted) {
        contentStarted = true
        writeThinkingActive.value = false
        writeThinkingCollapsed.value = true
      }
    }, writeAbort.signal, (t) => {
      writeThinking.value += t
      writeThinkingActive.value = true
    })
  } catch (e: any) {
    if (e?.name !== 'AbortError') ElMessage.error(e?.message || '生成失败')
  } finally {
    writeThinkingActive.value = false
    writeStreaming.value = false
    writeAbort = null
  }
}
async function applyWrite() {
  if (!writeOutput.value) return
  contentMd.value = writeOutput.value
  if (editorMode.value === 'rich') {
    try { const r: any = await postApi.convert({ md: writeOutput.value }); form.contentHtml = r.html || '' } catch { /* ignore */ }
  }
  writeDialog.value = false
  ElMessage.success('已应用到编辑器')
}

function resetPolishThinking() {
  polishThinking.value = ''
  polishThinkingActive.value = false
  polishThinkingCollapsed.value = false
}
function openPolish() { polishInstruction.value = ''; polishOutput.value = ''; resetPolishThinking(); polishDialog.value = true }
async function runPolish() {
  const html = await currentHtmlForAi()
  if (!html) { ElMessage.warning('没有可润色的内容'); return }
  polishOutput.value = ''
  resetPolishThinking()
  polishStreaming.value = true
  polishAbort = new AbortController()
  let contentStarted = false
  try {
    await streamSSE('/ai/polish', { contentHtml: html, instruction: polishInstruction.value }, (t) => {
      polishOutput.value += t
      if (!contentStarted) {
        contentStarted = true
        polishThinkingActive.value = false
        polishThinkingCollapsed.value = true
      }
    }, polishAbort.signal, (t) => {
      polishThinking.value += t
      polishThinkingActive.value = true
    })
  } catch (e: any) {
    if (e?.name !== 'AbortError') ElMessage.error(e?.message || '润色失败')
  } finally {
    polishThinkingActive.value = false
    polishStreaming.value = false
    polishAbort = null
  }
}
async function applyPolish() {
  if (!polishOutput.value) return
  contentMd.value = polishOutput.value
  if (editorMode.value === 'rich') {
    try { const r: any = await postApi.convert({ md: polishOutput.value }); form.contentHtml = r.html || '' } catch { /* ignore */ }
  }
  polishDialog.value = false
  ElMessage.success('已应用到编辑器')
}

async function save(publish: boolean) {
  if (!form.title.trim()) return ElMessage.warning('请输入标题')
  saving.value = true
  try {
    const payload: any = {
      title: form.title, slug: form.slug || undefined, summary: form.summary,
      categoryId: form.categoryId || null,
      tags: form.tags, coverAssetId: form.coverAssetId || null,
      visibility: form.visibility, allowComment: form.allowComment,
      seoTitle: form.seoTitle, seoDescription: form.seoDescription,
    }
    if (editorMode.value === 'md') {
      payload.contentHtml = ''
      payload.contentMd = contentMd.value
    } else {
      payload.contentHtml = form.contentHtml
    }
    if (form.visibility === 'password' && form.password) payload.password = form.password
    if (publish) {
      payload.status = 'published'
      if (publishDate.value) { payload.status = 'scheduled'; payload.publishedAt = publishDate.value }
    } else {
      payload.status = 'draft'
    }
    if (isEdit.value) await postApi.update(id.value!, payload)
    else await postApi.create(payload)
    ElMessage.success(publish ? (publishDate.value ? '定时发布已设置' : '发布成功') : '已保存草稿')
    router.push('/post')
  } catch (e: any) {
    ElMessage.error(e?.msg || '保存失败')
  } finally { saving.value = false }
}
</script>

<style scoped>
.title-input { font-size: 22px; margin-bottom: 16px; }
.title-input :deep(.el-input__inner) { font-size: 22px; height: 50px; }
.cover-preview { margin-top: 8px; }
.cover-preview img { max-width: 100%; max-height: 120px; border-radius: 6px; }
.editor-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  position: sticky;
  top: var(--vp-sticky-top);
  z-index: 21;
  background: #fff;
  padding: 0 0 12px;
}
.editor-toolbar.is-stuck::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: calc(-1 * var(--vp-sticky-top));
  height: var(--vp-sticky-top);
  background: #fff;
}
.editor-ai { display: flex; gap: 8px; }
.post-setting-card { position: sticky; top: var(--vp-sticky-top); }
.editor-card { overflow: visible; }
.editor-card :deep(.el-card__body) { overflow: visible; }
.md-editor { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 14px; }
.md-editor :deep(.el-textarea__inner) { font-family: inherit; line-height: 1.6; overscroll-behavior: contain; }
.ai-field { display: flex; flex-direction: column; gap: 6px; width: 100%; }
.ai-field .el-button { align-self: flex-start; }
.ai-field-btns { display: flex; gap: 8px; align-self: flex-start; }
.stream-actions { display: flex; align-items: center; gap: 10px; margin: 12px 0; flex-wrap: wrap; }
.stream-tip { color: #9ca3af; font-size: 12px; }
.stream-output { margin-top: 4px; }
.stream-output :deep(.el-textarea__inner) { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px; line-height: 1.6; }

.ai-think-block { margin: 8px 0; border: 1px solid #e5e7eb; border-radius: 6px; background: #fafafa; overflow: hidden; }
.ai-think-head { display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; cursor: pointer; user-select: none; background: #f3f4f6; font-size: 13px; color: #4b5563; }
.ai-think-title { display: inline-flex; align-items: center; gap: 6px; }
.ai-think-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #d1d5db; }
.ai-think-dot.active { background: #6366f1; animation: ai-think-pulse 1.2s ease-in-out infinite; }
.ai-think-toggle { color: #6366f1; font-size: 12px; }
.ai-think-content { margin: 0; padding: 10px 12px; max-height: 220px; overflow: auto; white-space: pre-wrap; word-break: break-word; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; line-height: 1.6; color: #6b7280; background: #fff; border-top: 1px solid #eee; }
@keyframes ai-think-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
</style>