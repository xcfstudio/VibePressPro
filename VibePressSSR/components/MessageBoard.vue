<template>
  <section class="message-board">
    <div class="mb-glow"></div>
    <div class="container">
      <div class="mb-head reveal">
        <h2 class="mb-title">留言板</h2>
        <p class="mb-subtitle">
          已收到 <b>{{ total }}</b> 条留言 · 留下你的想法，与大家交流
        </p>
      </div>

      <div class="mb-form-card reveal">
        <div class="mb-form-row">
          <input
            v-model="form.authorName"
            type="text"
            class="mb-input"
            placeholder="用户名（选填）"
            maxlength="32"
          />
          <input
            v-model="form.authorEmail"
            type="email"
            class="mb-input"
            placeholder="邮箱（选填）"
            maxlength="128"
          />
        </div>
        <textarea
          v-model="form.content"
          class="mb-textarea"
          placeholder="说点什么吧～ 最多 500 字"
          rows="4"
          maxlength="500"
        ></textarea>
        <div class="mb-form-actions">
          <span class="mb-count">{{ form.content.length }} / 500</span>
          <button class="mb-btn mb-btn-ghost" @click="clearForm">清空</button>
          <button
            class="mb-btn mb-btn-primary"
            :disabled="submitting || !form.content.trim()"
            @click="submit"
          >
            {{ submitting ? '提交中...' : '提交' }}
          </button>
        </div>
      </div>

      <div class="mb-list">
        <div
          v-for="m in messages"
          :key="m.id"
          class="mb-item"
        >
          <div class="mb-avatar" :style="avatarStyle(m.authorName)">
            {{ avatarLetter(m.authorName) }}
          </div>
          <div class="mb-item-body">
            <div class="mb-item-header">
              <span class="mb-author">
                {{ m.authorName || '匿名用户' }}
                <span v-if="pendingMessageIds.includes(m.id)" class="mb-mod-badge">AI审核中</span>
              </span>
              <span class="mb-time" :title="formatDate(m.createdAt)">
                {{ relativeTime(m.createdAt) }}
              </span>
            </div>
            <p class="mb-content">{{ m.content }}</p>
          </div>
        </div>
        <div v-if="!loading && messages.length === 0" class="mb-empty">
          <div class="mb-empty-icon">💬</div>
          <p>还没有留言，快来抢沙发吧～</p>
        </div>
      </div>

      <div v-if="hasMore" class="mb-loadmore">
        <button class="mb-loadmore-btn" :disabled="loading" @click="loadMore">
          {{ loading ? '加载中...' : '加载更多' }}
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
const api = usePublicApi()

const page = ref(1)
const pageSize = 10
const messages = ref<any[]>([])
const total = ref(0)
const loading = ref(false)
const submitting = ref(false)
const pendingMessageIds = ref<number[]>([])

const form = reactive({
  authorName: '',
  authorEmail: '',
  content: '',
})

const hasMore = computed(() => messages.value.length < total.value)

const { data: initData } = await useAsyncData('messages-init', () =>
  api.get('/message', { page: 1, pageSize })
)
if (initData.value) {
  messages.value = initData.value.list || []
  total.value = initData.value.total || 0
}

async function load(reset = false) {
  if (reset) { page.value = 1 }
  loading.value = true
  try {
    const data: any = await api.get('/message', { page: page.value, pageSize })
    messages.value = reset ? data.list : [...messages.value, ...data.list]
    total.value = data.total
  } catch {
    /* ignore */
  } finally {
    loading.value = false
  }
}

function loadMore() {
  page.value++
  load()
}

function clearForm() {
  form.authorName = ''
  form.authorEmail = ''
  form.content = ''
}

function showToast(text: string, error = false) {
  const el = document.createElement('div')
  el.className = 'mb-toast' + (error ? ' mb-toast-error' : '')
  el.textContent = text
  document.body.appendChild(el)
  setTimeout(() => el.remove(), 2500)
}

function findInList(id: number): boolean {
  return (messages.value || []).some((m) => m.id === id)
}

async function pollMessageStatus(id: number, attempts = 0) {
  if (attempts >= 10) {
    pendingMessageIds.value = pendingMessageIds.value.filter((x) => x !== id)
    return
  }
  await new Promise((r) => setTimeout(r, 3000))
  try { await load(true) } catch { /* 轮询失败忽略，下次继续 */ }
  if (!findInList(id)) {
    pendingMessageIds.value = pendingMessageIds.value.filter((x) => x !== id)
    showToast('你的留言因内容问题未通过审核，已转人工复核')
    return
  }
  void pollMessageStatus(id, attempts + 1)
}

async function submit() {
  if (!form.content.trim() || submitting.value) return
  submitting.value = true
  const draftName = form.authorName
  const draftContent = form.content
  try {
    const res: any = await api.post('/message', {
      authorName: draftName,
      authorEmail: form.authorEmail,
      content: draftContent,
    })
    const newId = res?.id
    if (newId && res?.status === 'approved') {
      messages.value.unshift({
        id: newId,
        authorName: draftName || '匿名用户',
        authorEmail: form.authorEmail || '',
        content: draftContent,
        createdAt: new Date().toISOString(),
      })
      total.value++
    }
    clearForm()
    showToast(res?.message || '提交成功')
    if (newId && res?.aiStatus === 'pending') {
      pendingMessageIds.value.push(newId)
      void pollMessageStatus(newId)
    }
    await load(true)
  } catch (e: any) {
    showToast(e?.message || '提交失败，请重试', true)
  } finally {
    submitting.value = false
  }
}

function formatDate(v: string) {
  if (!v) return ''
  const d = new Date(v)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

function relativeTime(v: string) {
  if (!v) return ''
  const t = new Date(v).getTime()
  if (isNaN(t)) return ''
  const diff = Date.now() - t
  const min = Math.floor(diff / 60000)
  if (min < 1) return '刚刚'
  if (min < 60) return `${min} 分钟前`
  const hour = Math.floor(min / 60)
  if (hour < 24) return `${hour} 小时前`
  const day = Math.floor(hour / 24)
  if (day < 30) return `${day} 天前`
  return formatDate(v).slice(0, 10)
}

const avatarGradients = [
  'linear-gradient(135deg,#667eea,#764ba2)',
  'linear-gradient(135deg,#f093fb,#f5576c)',
  'linear-gradient(135deg,#4facfe,#00f2fe)',
  'linear-gradient(135deg,#43e97b,#38f9d7)',
  'linear-gradient(135deg,#fa709a,#fee140)',
  'linear-gradient(135deg,#30cfd0,#330867)',
  'linear-gradient(135deg,#a18cd1,#fbc2eb)',
]
function avatarLetter(name?: string) {
  const ch = (name || '匿').trim().charAt(0)
  return (ch ? ch.toUpperCase() : '匿') || '匿'
}
function avatarStyle(name?: string) {
  const key = (name || '匿').trim()
  let hash = 0
  for (let i = 0; i < key.length; i++) {
    hash = key.charCodeAt(i) + ((hash << 5) - hash)
  }
  const g = avatarGradients[Math.abs(hash) % avatarGradients.length]
  return { background: g }
}
</script>

<style scoped>
.message-board {
  position: relative;
  padding: clamp(48px, 8vw, 84px) 0;
  background: var(--mb-bg);
  overflow: hidden;
}
.mb-glow {
  position: absolute;
  top: -160px;
  left: 50%;
  width: 760px;
  max-width: 100%;
  height: 420px;
  transform: translateX(-50%);
  background: radial-gradient(ellipse at center, rgba(var(--primary-rgb), .16), transparent 65%);
  pointer-events: none;
}

.mb-head {
  text-align: center;
  margin-bottom: 32px;
}
.mb-title {
  margin: 0;
  font-size: clamp(28px, 5vw, 40px);
  font-weight: 800;
  letter-spacing: -0.5px;
  background: var(--hero-title-grad, linear-gradient(120deg, #4338ca 0%, #7c3aed 50%, #2563eb 100%));
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}
.mb-subtitle {
  margin: 10px 0 0;
  color: var(--text-light);
  font-size: 15px;
}
.mb-subtitle b {
  color: var(--primary);
  font-weight: 700;
}

.mb-form-card {
  max-width: 760px;
  margin: 0 auto 40px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 18px;
  padding: clamp(18px, 3vw, 24px);
  box-shadow: 0 10px 34px rgba(var(--primary-rgb), .1);
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.mb-form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}
.mb-input {
  width: 100%;
  padding: 13px 15px;
  border: 1px solid var(--border);
  border-radius: 12px;
  font-size: 15px;
  background: var(--bg-soft);
  transition: border-color .2s, box-shadow .2s, background .2s;
  outline: none;
}
.mb-input:focus {
  border-color: var(--primary);
  background: var(--bg);
  box-shadow: 0 0 0 3px rgba(var(--primary-rgb), .14);
}
.mb-textarea {
  width: 100%;
  padding: 13px 15px;
  border: 1px solid var(--border);
  border-radius: 12px;
  font-size: 15px;
  background: var(--bg-soft);
  resize: vertical;
  min-height: 110px;
  font-family: inherit;
  transition: border-color .2s, box-shadow .2s, background .2s;
  outline: none;
}
.mb-textarea:focus {
  border-color: var(--primary);
  background: var(--bg);
  box-shadow: 0 0 0 3px rgba(var(--primary-rgb), .14);
}
.mb-form-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}
.mb-count {
  margin-right: auto;
  font-size: 12px;
  color: var(--text-muted);
}
.mb-btn {
  padding: 10px 26px;
  border: none;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: transform .2s, box-shadow .2s, opacity .2s, background .2s;
}
.mb-btn:disabled { opacity: .5; cursor: not-allowed; }
.mb-btn-primary {
  background: var(--grad-brand);
  color: #fff;
  box-shadow: 0 6px 18px rgba(var(--primary-rgb), .35);
}
.mb-btn-primary:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 8px 22px rgba(var(--primary-rgb), .45); }
.mb-btn-ghost {
  background: var(--bg-hover);
  color: var(--text);
}
.mb-btn-ghost:hover:not(:disabled) { background: var(--border); }

.mb-list {
  max-width: 760px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.mb-item {
  position: relative;
  display: flex;
  gap: 14px;
  background: var(--bg);
  border: 1px solid var(--border-light);
  border-radius: 14px;
  padding: 16px 18px;
  transition: transform .25s ease, box-shadow .25s ease, border-color .25s ease;
  animation: mb-item-in .45s cubic-bezier(.22, .61, .36, 1) both;
}
.mb-item:nth-child(even) { background: var(--primary-soft); }
.mb-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 10px 28px rgba(var(--primary-rgb), .14);
  border-color: rgba(var(--primary-rgb), .35);
}
.mb-item::before {
  content: '';
  position: absolute;
  left: 0;
  top: 16px;
  bottom: 16px;
  width: 3px;
  background: var(--grad-brand);
  border-radius: 3px;
}
.mb-avatar {
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-weight: 700;
  font-size: 15px;
  box-shadow: 0 3px 10px rgba(0, 0, 0, .15);
}
.mb-item-body {
  min-width: 0;
  flex: 1;
}
.mb-item-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 6px;
  flex-wrap: wrap;
}
.mb-author {
  font-weight: 700;
  font-size: 15px;
  color: var(--text);
}
.mb-mod-badge {
  display: inline-block;
  margin-left: 8px;
  padding: 1px 8px;
  font-size: 11px;
  font-weight: 600;
  color: #b45309;
  background: #fef3c7;
  border-radius: 10px;
  vertical-align: middle;
}
.mb-time {
  font-size: 12px;
  color: var(--text-muted);
  white-space: nowrap;
}
.mb-content {
  margin: 0;
  color: var(--text);
  font-size: 15px;
  line-height: 1.7;
  word-break: break-word;
}

.mb-empty {
  text-align: center;
  color: var(--text-muted);
  padding: 40px 0 8px;
  font-size: 14px;
}
.mb-empty-icon {
  font-size: 40px;
  margin-bottom: 10px;
  opacity: .8;
}
.mb-empty p { margin: 0; }

.mb-loadmore {
  text-align: center;
  margin-top: 32px;
}
.mb-loadmore-btn {
  padding: 12px 44px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--bg);
  color: var(--text);
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: all .2s;
}
.mb-loadmore-btn:hover:not(:disabled) {
  border-color: var(--primary);
  color: var(--primary);
  transform: translateY(-1px);
  box-shadow: 0 6px 18px rgba(var(--primary-rgb), .18);
}
.mb-loadmore-btn:disabled { opacity: .5; cursor: not-allowed; }

@keyframes mb-item-in {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: none; }
}

.mb-toast {
  position: fixed;
  top: 80px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(17, 24, 39, .92);
  color: #fff;
  padding: 12px 24px;
  border-radius: 8px;
  font-size: 14px;
  z-index: 9999;
  box-shadow: 0 8px 24px rgba(0, 0, 0, .15);
  animation: mb-toast-in .25s ease;
}
.mb-toast-error { background: rgba(220, 38, 38, .92); }
@keyframes mb-toast-in {
  from { opacity: 0; transform: translate(-50%, -8px); }
  to { opacity: 1; transform: translate(-50%, 0); }
}

[data-theme="dark"] .message-board {
  --mb-bg: linear-gradient(180deg, #0a0f1e 0%, #0f172a 50%, #111827 100%);
}
[data-theme="dark"] .mb-glow {
  background: radial-gradient(ellipse at center, rgba(var(--primary-rgb), .22), transparent 65%);
}
[data-theme="dark"] .mb-form-card {
  border-color: rgba(var(--primary-rgb), .25);
  box-shadow: 0 10px 34px rgba(0, 0, 0, .45);
}

@media (max-width: 640px) {
  .message-board { padding: 36px 0; }
  .mb-head { margin-bottom: 24px; }
  .mb-form-card {
    margin-bottom: 30px;
    gap: 12px;
    padding: 16px;
    border-radius: 16px;
  }
  .mb-form-row { grid-template-columns: 1fr; gap: 12px; }
  .mb-input, .mb-textarea { padding: 12px 14px; font-size: 14px; }
  .mb-form-actions { flex-wrap: wrap; }
  .mb-count { width: 100%; order: 3; text-align: right; }
  .mb-btn { flex: 1; padding: 11px 0; }
  .mb-item { padding: 14px; gap: 12px; }
  .mb-avatar { width: 34px; height: 34px; font-size: 14px; }
  .mb-item-header { flex-direction: column; align-items: flex-start; gap: 2px; }
  .mb-content { font-size: 14px; }
  .mb-loadmore-btn { padding: 11px 36px; font-size: 14px; }
}

@media (prefers-reduced-motion: reduce) {
  .mb-item { animation: none; }
  .mb-item:hover { transform: none; }
}
</style>