<template>
  <div class="page-container">
    <div class="page-header"><h2>站点配置</h2><el-button type="primary" :loading="saving" :disabled="!isDirty" @click="save">保存配置<template v-if="isDirty">（{{ dirtyKeys.length }} 项待保存）</template></el-button></div>
    <el-card v-loading="loading">
      <el-tabs type="border-card">
        <el-tab-pane label="站点信息">
          <el-form label-position="top">
            <el-row :gutter="16">
              <el-col :span="12"><el-form-item label="站点名称"><el-input v-model="values['site.name']" /></el-form-item></el-col>
              <el-col :span="12"><el-form-item label="站点 URL"><el-input v-model="values['site.url']" /></el-form-item></el-col>
              <el-col :span="24"><el-form-item label="站点描述"><el-input v-model="values['site.description']" type="textarea" :rows="2" /></el-form-item></el-col>
              <el-col :span="24"><el-form-item label="备案信息"><el-input v-model="values['site.icp']" /></el-form-item></el-col>
              <el-col :span="24">
                <el-form-item label="自定义 Head 标签（HTML）">
                  <el-input
                    v-model="values['site.headExtra']"
                    type="textarea"
                    :rows="5"
                    placeholder='如：<meta name="baidu-site-verification" content="codeva-xxxx" />'
                  />
                  <div class="form-tip">自定义注入到访客端页面 <code>&lt;head&gt;</code> 中的 HTML 标签，主要用于百度 / Google / Bing 等站点验证，也可放置统计脚本等。支持 <code>meta</code>、<code>link</code>、<code>script</code>、<code>style</code>、<code>noscript</code> 标签；保存后刷新访客端页面生效。</div>
                </el-form-item>
              </el-col>
            </el-row>
          </el-form>
        </el-tab-pane>
        <el-tab-pane label="互动设置">
          <el-form label-position="top">
            <el-form-item label="每页文章数"><el-input-number v-model="values['post.pageSize']" :min="1" :max="50" /></el-form-item>
            <el-form-item label="评论需登录"><el-switch v-model="values['comment.requireLogin']" /></el-form-item>
            <el-form-item label="评论自动放行"><el-switch v-model="values['comment.autoApprove']" /></el-form-item>
            <el-form-item label="评论敏感词过滤"><el-switch v-model="values['comment.sensitiveFilter']" /></el-form-item>
            <el-form-item label="AI 审核评论">
              <el-switch v-model="values['comment.aiModerate']" />
              <div class="form-tip">开启后新评论先由 AI 判定；AI 判不通过或无法判定时统一转「待审」，需在「评论管理」人工复核。需先在「AI 设置」中完成 AI 配置。</div>
            </el-form-item>
            <el-form-item label="显示留言板">
              <el-switch v-model="values['message.enabled']" />
              <div class="form-tip">关闭后，访客端首页的留言板模块将隐藏（已提交的留言不会删除，重新开启即可恢复显示）</div>
            </el-form-item>
            <el-form-item label="留言自动放行"><el-switch v-model="values['message.autoApprove']" /></el-form-item>
            <el-form-item label="AI 审核留言">
              <el-switch v-model="values['message.aiModerate']" />
              <div class="form-tip">开启后新留言先展示，由 AI 异步判定；AI 判不通过或无法判定时撤回并转「待审」，需在「留言管理」人工复核。需先在「AI 设置」中完成 AI 配置。</div>
            </el-form-item>
            <el-form-item label="开放注册"><el-switch v-model="values['user.allowRegister']" /></el-form-item>
          </el-form>
        </el-tab-pane>
        <el-tab-pane label="安全设置">
          <el-form label-position="top">
            <el-form-item label="启用超管 TOTP 动态码登录">
              <el-switch v-model="values['security.totpEnabled']" />
              <div class="form-tip">开启后，登录页将出现令牌动态码登录入口，仅绑定的超管账号可使用</div>
            </el-form-item>
            <el-form-item label="TOTP 密钥（Secret）">
              <div class="secret-row">
                <el-input
                  v-model="values['security.totpSecret']"
                  :type="showSecret ? 'text' : 'password'"
                  placeholder="请输入或生成密钥"
                  v-no-autofill
                />
                <el-button @click="showSecret = !showSecret">{{ showSecret ? '隐藏' : '显示' }}</el-button>
                <el-button type="primary" :loading="generating" @click="onGenerateSecret">生成密钥</el-button>
              </div>
              <div class="form-tip">此密钥为 TOTP 根密钥：可扫码绑定到验证器 App，也可烧录至外置 U 盾，两者参数一致（30s / 6位 / SHA1）。生成后请妥善保管。</div>
              <div class="qr-toggle-row"><el-button link type="primary" @click="toggleQr">{{ showQr ? '收起二维码' : '显示绑定二维码' }}</el-button></div>
            </el-form-item>
            <div v-if="showQr" class="totp-bind-block">
              <el-alert type="warning" :closable="false" show-icon class="totp-warn" title="安全提醒：此二维码等同于登录密钥，请勿外传、截图或被附近摄像头拍摄；绑定完成后建议立即收起。" />
              <div class="totp-bind-row">
                <div class="totp-qr-box">
                  <img v-if="qrDataUrl" :src="qrDataUrl" alt="TOTP 二维码" class="totp-qr-img" />
                  <el-empty v-else description="请先生成或输入密钥" :image-size="72" />
                </div>
                <div class="totp-bind-info">
                  <el-form-item label="账号标签（account）" style="margin-bottom:10px">
                    <el-input v-model="account" placeholder="验证器 App 中显示的账号名，默认当前登录用户" clearable />
                  </el-form-item>
                  <div class="totp-param">周期 30s · 6 位 · SHA1</div>
                  <div class="totp-url">
                    <span class="totp-url-text">{{ qrUrl || '—' }}</span>
                    <el-button link type="primary" @click="copyOtpUrl" :disabled="!qrUrl">复制</el-button>
                  </div>
                  <div class="form-tip">用 Google / Microsoft Authenticator 等验证器 App 扫码即可绑定；扫码后请点击顶部「保存配置」使密钥生效。</div>
                </div>
              </div>
            </div>
            <el-form-item label="绑定超管用户 ID">
              <el-input-number v-model="values['security.totpUserId']" :min="0" controls-position="right" style="width: 100%" />
              <div class="form-tip">填 0 表示自动绑定角色为「超级管理员」的首个账号；指定 ID 则仅该账号可使用 TOTP 登录</div>
            </el-form-item>
          </el-form>
        </el-tab-pane>
        <el-tab-pane label="外观与作者">
          <el-form label-position="top">
            <h3 class="group-title">作者卡片</h3>
            <div class="form-tip" style="margin-bottom:14px">用于首页侧栏「关于作者」卡片；留空时将使用站点名称与描述兜底</div>
            <el-row :gutter="16">
              <el-col :span="12"><el-form-item label="作者昵称"><el-input v-model="values['site.authorName']" placeholder="如：张三" /></el-form-item></el-col>
              <el-col :span="12">
                <el-form-item label="头像">
                  <div class="avatar-row">
                    <el-avatar :size="44" :src="values['site.authorAvatar']">{{ (values['site.authorName'] || 'A').charAt(0) }}</el-avatar>
                    <el-input v-model="values['site.authorAvatar']" placeholder="头像图片 URL" style="flex:1" />
                    <el-button @click="openAvatarPicker">选择</el-button>
                  </div>
                </el-form-item>
              </el-col>
              <el-col :span="24"><el-form-item label="作者简介"><el-input v-model="values['site.authorBio']" type="textarea" :rows="2" placeholder="一句话介绍自己" /></el-form-item></el-col>
            </el-row>

            <h3 class="group-title">社交链接</h3>
            <div v-for="(s, i) in values['site.authorSocial']" :key="i" class="social-row">
              <el-input v-model="s.platform" placeholder="平台 github/twitter/email" style="width:160px" />
              <el-input v-model="s.name" placeholder="显示名（可选）" style="width:140px" />
              <el-input v-model="s.url" placeholder="链接地址" style="flex:1" />
              <el-button type="danger" link @click="removeSocial(i)">删除</el-button>
            </div>
            <el-button size="small" @click="addSocial" style="margin-bottom:8px">+ 添加社交链接</el-button>

            <h3 class="group-title">主题</h3>
            <el-form-item label="默认主题">
              <el-radio-group v-model="values['site.themeDefault']">
                <el-radio label="light">浅色</el-radio>
                <el-radio label="dark">深色</el-radio>
                <el-radio label="system">跟随系统</el-radio>
              </el-radio-group>
              <div class="form-tip">用户首次访问时的默认主题；用户手动切换后会记住其选择（localStorage）</div>
            </el-form-item>
            <el-form-item label="主题色（主色调）">
              <div class="theme-color-row">
                <el-color-picker v-model="values['site.themeColor']" :predefine="presetColors" color-format="hex" />
                <span class="theme-color-val">{{ values['site.themeColor'] }}</span>
                <el-button link type="primary" @click="resetThemeColor">恢复默认</el-button>
              </div>
              <div class="form-tip">访客端（SSR）的主色调，保存后刷新访客端页面生效；深色模式会自动派生出对应的柔和色与渐变</div>
            </el-form-item>

            <h3 class="group-title">首页轮播</h3>
            <el-form-item label="自动切换间隔">
              <el-input-number v-model="values['banner.interval']" :min="1000" :max="60000" :step="1000" controls-position="right" style="width:200px" />
              <span style="margin-left:10px;color:var(--el-text-color-secondary);font-size:13px">毫秒（如 5000 = 5 秒）</span>
              <div class="form-tip">首页 Banner 轮播图自动切换到下一张的时间间隔；保存后刷新访客端首页生效。</div>
            </el-form-item>

            <h3 class="group-title">后台登录页</h3>
            <el-form-item label="登录页背景图">
              <div class="avatar-row">
                <div class="login-bg-preview" v-if="values['admin.loginBg']">
                  <img :src="values['admin.loginBg']" alt="背景预览" />
                </div>
                <el-input v-model="values['admin.loginBg']" placeholder="背景图片 URL，留空使用默认渐变" style="flex:1" />
                <el-button @click="openBgPicker">选择</el-button>
                <el-button @click="values['admin.loginBg'] = ''" :disabled="!values['admin.loginBg']">清除</el-button>
              </div>
              <div class="form-tip">建议尺寸 1920×1080 以上；留空时使用默认紫蓝渐变背景。保存后退出登录即可在登录页查看效果。</div>
            </el-form-item>
          </el-form>
        </el-tab-pane>
        <el-tab-pane label="导航菜单">
          <el-form label-position="top">
            <div class="form-tip" style="margin-bottom:14px">
              自定义顶部导航按钮，显示在「首页」「归档」与搜索图标之间；站内链接用相对路径（如 <code>/category/xxx</code>、<code>/page/xxx</code>），站外链接以 <code>http(s)://</code> 开头。不配置则不显示额外按钮。
            </div>
            <div class="nav-quick-row">
              <span class="nav-quick-label">快速插入：</span>
              <el-select v-model="pickedCat" placeholder="选择分类" clearable style="width:180px" @change="insertCatLink">
                <el-option v-for="c in catList" :key="c.id" :label="c.name" :value="c" />
              </el-select>
              <el-select v-model="pickedPage" placeholder="选择单页" clearable style="width:180px" @change="insertPageLink">
                <el-option v-for="p in pageList" :key="p.id" :label="p.title" :value="p" />
              </el-select>
            </div>
            <div v-for="(m, i) in values['site.navMenu']" :key="i" class="nav-item-row">
              <div class="nav-item-sort">
                <el-button link :disabled="i === 0" @click="moveNav(i, -1)" title="上移">↑</el-button>
                <el-button link :disabled="i === (values['site.navMenu'] || []).length - 1" @click="moveNav(i, 1)" title="下移">↓</el-button>
              </div>
              <el-input v-model="m.name" placeholder="按钮名称" style="width:150px" />
              <el-input v-model="m.url" placeholder="链接地址，如 /category/xxx" style="flex:1" />
              <el-tooltip content="新标签页打开" placement="top">
                <el-switch v-model="m.openInNewTab" />
              </el-tooltip>
              <el-button type="danger" link @click="removeNav(i)">删除</el-button>
            </div>
            <el-empty v-if="!(values['site.navMenu'] || []).length" description="暂无自定义按钮，点击下方添加或使用快速插入" :image-size="80" />
            <el-button size="small" @click="addNav" style="margin-top:8px">+ 添加自定义按钮</el-button>
          </el-form>
        </el-tab-pane>
        <el-tab-pane label="AI 设置">
          <el-form label-position="top">
            <el-form-item label="启用 AI 功能">
              <el-switch v-model="values['ai.enabled']" />
              <div class="form-tip">启用后，文章编辑页与评论审核中的 AI 按钮才会可用。未启用时「测试连接」仍可单独验证连通性。</div>
            </el-form-item>
            <div class="group-title">服务商连接</div>
            <el-form-item label="服务商名称">
              <el-input v-model="values['ai.provider']" placeholder="如：OpenAI / DeepSeek / 豆包 / 千问 / Ollama" />
              <div class="form-tip">填写 <code>ollama</code>（或地址含 11434）时将自动走 Ollama 原生接口。是否展示推理过程由下方「展示推理过程」开关控制。</div>
            </el-form-item>
            <el-form-item label="接口地址 Base URL">
              <el-input v-model="values['ai.baseUrl']" placeholder="https://api.openai.com/v1" v-no-autofill />
              <div class="form-tip">OpenAI 兼容地址。本地 Ollama 填 <code>http://localhost:11434/v1</code>。</div>
            </el-form-item>
            <el-form-item label="API Key">
              <el-input v-model="values['ai.apiKey']" type="password" show-password placeholder="在线服务商必填；本地 Ollama 可留空" v-no-autofill />
              <div class="form-tip">当前为明文存储，先跑通功能。留空时请求不会携带 Authorization 头。</div>
            </el-form-item>
            <div class="ai-row">
              <el-form-item label="模型" style="flex:1"><el-input v-model="values['ai.model']" placeholder="如：gpt-4o-mini / deepseek-chat / qwen3.5:0.8b" /></el-form-item>
              <el-form-item label="超时(ms)" style="width:180px"><el-input-number v-model="values['ai.timeout']" :min="1000" :max="300000" :step="1000" controls-position="right" style="width:100%" /></el-form-item>
              <el-form-item label="Temperature" style="width:160px"><el-input-number v-model="values['ai.temperature']" :min="0" :max="2" :step="0.1" controls-position="right" style="width:100%" /></el-form-item>
            </div>
            <el-form-item label="展示推理过程（Thinking）">
              <el-switch v-model="values['ai.allowThink']" />
              <div class="form-tip">开启后，AI 写作/润色时若模型输出推理过程，推理内容会在编辑页实时展示，推理结束后自动折叠并开始输出正文。对 Ollama 会同时启用其原生 <code>think</code> 参数；关闭可显著加快生成速度。</div>
            </el-form-item>
            <div class="ai-test-row">
              <el-button type="primary" :loading="aiTesting" @click="onTestAi">测试连接</el-button>
              <span v-if="aiTestResult" class="ai-test-msg" :class="aiTestResult.ok ? 'ok' : 'err'">
                {{ aiTestResult.ok ? `连接成功（模型 ${aiTestResult.model}，耗时 ${aiTestResult.latency}ms）` : `连接失败：${aiTestResult.error}` }}
              </span>
              <span class="form-tip" style="margin-left:auto">测试读取的是已保存的配置，请先点击底部「保存配置」。</span>
            </div>

            <div class="group-title">提示词模板</div>
            <div class="form-tip" style="margin-bottom:12px">
              支持变量占位符：摘要/SEO 用 <code v-text="'{{title}}'"></code> <code v-text="'{{content}}'"></code>；写作 <code v-text="'{{prompt}}'"></code>；润色 <code v-text="'{{content}}'"></code> <code v-text="'{{instruction}}'"></code>；评论审核 <code v-text="'{{comment}}'"></code>。
              <el-button link type="primary" @click="onResetPrompts" style="padding:0 6px">恢复默认模板</el-button>
            </div>
            <div v-for="p in PROMPT_FIELDS" :key="p.key" class="prompt-block">
              <div class="prompt-label">{{ p.label }} <span class="prompt-key">({{ p.key }})</span></div>
              <el-input v-model="aiPrompts[p.key]" type="textarea" :autosize="{ minRows: 3, maxRows: 12 }" />
            </div>
          </el-form>
        </el-tab-pane>
        <el-tab-pane label="全部配置项">
          <el-table :data="settings">
            <el-table-column prop="key" label="键" width="240" />
            <el-table-column label="值" min-width="320">
              <template #default="{ row }">
                <template v-if="typeof values[row.key] === 'boolean'">
                  <el-switch v-model="values[row.key]" />
                </template>
                <template v-else-if="typeof values[row.key] === 'number'">
                  <el-input-number v-model="values[row.key]" controls-position="right" style="width: 100%" />
                </template>
                <template v-else-if="typeof values[row.key] === 'string'">
                  <el-input v-model="values[row.key]" />
                </template>
                <template v-else>
                  <el-input
                    v-model="jsonText[row.key]"
                    type="textarea"
                    :autosize="{ minRows: 1, maxRows: 6 }"
                    @change="parseJson(row.key)"
                  />
                </template>
              </template>
            </el-table-column>
            <el-table-column prop="group" label="分组" width="120" />
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </el-card>

    <AssetPicker v-model="avatarPickerDialog" title="选择头像" @pick="pickAvatar" />
    <AssetPicker v-model="bgPickerDialog" title="选择登录页背景图" @pick="pickBg" />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import QRCode from 'qrcode'
import { settingApi, authApi, taxonomyApi, miscApi, aiApi } from '@/api'
import { useUserStore } from '@/stores/user'
import AssetPicker from '@/components/AssetPicker.vue'

const userStore = useUserStore()
const settings = ref<any[]>([])
const values = reactive<any>({})
const jsonText = reactive<Record<string, string>>({})
const original = ref<Record<string, any>>({})
const loading = ref(false)
const saving = ref(false)
const showSecret = ref(false)
const generating = ref(false)

const TOTP_PARAMS = { period: 30, digits: 6, algorithm: 'SHA1' } as const
const account = ref('')
const showQr = ref(false)
const qrDataUrl = ref('')
const qrUrl = computed(() => {
  const secret = String(values['security.totpSecret'] || '').trim()
  if (!secret) return ''
  const issuer = String(values['site.name'] || '').trim() || 'VibePressPro'
  const acc = String(account.value || '').trim()
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(acc)}`
  return `otpauth://totp/${label}?secret=${encodeURIComponent(secret)}&issuer=${encodeURIComponent(issuer)}&period=${TOTP_PARAMS.period}&digits=${TOTP_PARAMS.digits}&algorithm=${TOTP_PARAMS.algorithm}`
})
async function renderQr() {
  if (!showQr.value) { qrDataUrl.value = ''; return }
  const url = qrUrl.value
  if (!url) { qrDataUrl.value = ''; return }
  try { qrDataUrl.value = await QRCode.toDataURL(url, { width: 200, margin: 2 }) }
  catch { qrDataUrl.value = '' }
}
watch(qrUrl, renderQr, { immediate: true })
function toggleQr() {
  showQr.value = !showQr.value
  if (showQr.value) renderQr(); else qrDataUrl.value = ''
}
async function copyOtpUrl() {
  if (!qrUrl.value) return
  try { await navigator.clipboard.writeText(qrUrl.value); ElMessage.success('链接已复制') }
  catch { ElMessage.error('复制失败，请手动选择文本复制') }
}

function deepClone(v: any) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)) }
function stableStringify(v: any): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v)
  if (Array.isArray(v)) return '[' + v.map(stableStringify).join(',') + ']'
  const keys = Object.keys(v).sort()
  return '{' + keys.map(k => JSON.stringify(k) + ':' + stableStringify(v[k])).join(',') + '}'
}
function isEqual(a: any, b: any) { return stableStringify(a) === stableStringify(b) }

const PROMPT_FIELDS = [
  { key: 'postSummary', label: '文章摘要' },
  { key: 'seoTitle', label: 'SEO 标题' },
  { key: 'seoDescription', label: 'SEO 描述' },
  { key: 'commentModerate', label: '评论审核' },
  { key: 'postWrite', label: 'AI 撰写正文' },
  { key: 'postPolish', label: 'AI 润色正文' },
]
const aiPrompts = reactive<Record<string, string>>({})
const aiTesting = ref(false)
const aiTestResult = ref<{ ok: boolean; model?: string; latency?: number; error?: string } | null>(null)

const dirtyKeys = computed<string[]>(() => {
  const current: Record<string, any> = { ...values, 'ai.prompts': { ...aiPrompts } }
  const keys = new Set([...Object.keys(original.value), ...Object.keys(current)])
  return [...keys].filter(k => !isEqual(original.value[k], current[k]))
})
const isDirty = computed(() => dirtyKeys.value.length > 0)

async function onTestAi() {
  aiTesting.value = true
  aiTestResult.value = null
  try {
    aiTestResult.value = await aiApi.test() as any
  } catch (e: any) {
    aiTestResult.value = { ok: false, error: e?.message || '请求失败' }
  } finally {
    aiTesting.value = false
  }
}
async function onResetPrompts() {
  try {
    await ElMessageBox.confirm('确定恢复全部提示词模板为系统默认值？当前编辑将被覆盖。', '提示', { type: 'warning' })
    const res: any = await aiApi.resetPrompts()
    Object.assign(aiPrompts, res || {})
    ElMessage.success('已恢复默认模板，点击「保存配置」生效')
  } catch { /* canceled */ }
}

const DEFAULT_THEME_COLOR = '#6366f1'
const presetColors = ['#6366f1', '#8b5cf6', '#ec4899', '#ef4444', '#f59e0b', '#10b981', '#14b8a6', '#06b6d4', '#3b82f6', '#64748b']
function resetThemeColor() { values['site.themeColor'] = DEFAULT_THEME_COLOR }

const avatarPickerDialog = ref(false)
const bgPickerDialog = ref(false)

const catList = ref<any[]>([])
const pageList = ref<any[]>([])
const pickedCat = ref<any>(null)
const pickedPage = ref<any>(null)

function flattenCats(list: any[], depth = 0, out: any[] = []) {
  for (const c of list || []) {
    out.push({ ...c, _depth: depth })
    if (c.children?.length) flattenCats(c.children, depth + 1, out)
  }
  return out
}
function ensureNavMenu() {
  if (!Array.isArray(values['site.navMenu'])) values['site.navMenu'] = []
}
function addNav() {
  ensureNavMenu()
  values['site.navMenu'].push({ name: '', url: '', openInNewTab: false })
}
function removeNav(i: number) {
  ensureNavMenu()
  values['site.navMenu'].splice(i, 1)
}
function moveNav(i: number, dir: number) {
  ensureNavMenu()
  const arr = values['site.navMenu']
  const j = i + dir
  if (j < 0 || j >= arr.length) return
  const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp
}
function insertCatLink(c: any) {
  if (!c) return
  ensureNavMenu()
  values['site.navMenu'].push({ name: c.name, url: `/category/${c.slug}`, openInNewTab: false })
  pickedCat.value = null
}
function insertPageLink(p: any) {
  if (!p) return
  ensureNavMenu()
  values['site.navMenu'].push({ name: p.title, url: `/page/${p.slug}`, openInNewTab: false })
  pickedPage.value = null
}

function addSocial() {
  if (!Array.isArray(values['site.authorSocial'])) values['site.authorSocial'] = []
  values['site.authorSocial'].push({ platform: '', name: '', url: '' })
}
function removeSocial(i: number) {
  values['site.authorSocial'].splice(i, 1)
}
function openAvatarPicker() {
  avatarPickerDialog.value = true
}
function pickAvatar(a: any) {
  values['site.authorAvatar'] = a.url
}
function openBgPicker() {
  bgPickerDialog.value = true
}
function pickBg(a: any) {
  values['admin.loginBg'] = a.url
}

async function load() {
  loading.value = true
  try {
    settings.value = await settingApi.all() as any
    settings.value.forEach(s => {
      values[s.key] = s.value
      if (s.value !== null && typeof s.value === 'object') {
        jsonText[s.key] = JSON.stringify(s.value, null, 2)
      } else if (s.value === null) {
        jsonText[s.key] = 'null'
      }
    })
    if (values['site.authorSocial'] == null) values['site.authorSocial'] = []
    if (values['message.enabled'] == null) values['message.enabled'] = true
    if (values['banner.interval'] == null) values['banner.interval'] = 5000
    if (values['ai.allowThink'] == null) values['ai.allowThink'] = false
    if (values['site.themeDefault'] == null) values['site.themeDefault'] = 'system'
    if (values['site.themeColor'] == null) values['site.themeColor'] = DEFAULT_THEME_COLOR
    if (values['admin.loginBg'] == null) values['admin.loginBg'] = ''
    if (values['site.headExtra'] == null) values['site.headExtra'] = ''
    if (!Array.isArray(values['site.navMenu'])) values['site.navMenu'] = []
    PROMPT_FIELDS.forEach(p => { if (!(p.key in aiPrompts)) aiPrompts[p.key] = '' })
    const storedPrompts = values['ai.prompts']
    if (storedPrompts && typeof storedPrompts === 'object') Object.assign(aiPrompts, storedPrompts)
    else {
      try {
        const fetched: any = await aiApi.prompts()
        if (fetched && typeof fetched === 'object') {
          Object.assign(aiPrompts, fetched)
          values['ai.prompts'] = { ...fetched }
        }
      } catch { /* ignore */ }
    }
    try { catList.value = flattenCats(await taxonomyApi.categories() as any) } catch { catList.value = [] }
    try { pageList.value = (await miscApi.pages() as any) || [] } catch { pageList.value = [] }
    if (!userStore.userInfo) { try { await userStore.fetchUserInfo() } catch { /* ignore */ } }
    if (!account.value) account.value = userStore.userInfo?.username || ''
    original.value = deepClone(values)
  } finally { loading.value = false }
}
onMounted(load)

function onBeforeUnload(e: BeforeUnloadEvent) {
  if (isDirty.value) { e.preventDefault(); e.returnValue = '' }
}
onMounted(() => window.addEventListener('beforeunload', onBeforeUnload))
onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload))
onBeforeRouteLeave(async () => {
  if (!isDirty.value) return true
  try {
    await ElMessageBox.confirm('有未保存的配置改动，确定离开当前页面？', '提示', { type: 'warning', confirmButtonText: '离开', cancelButtonText: '继续编辑' })
    return true
  } catch { return false }
})
function parseJson(key: string) {
  try {
    values[key] = JSON.parse(jsonText[key])
  } catch {
    ElMessage.error(`配置项 ${key} 的值不是有效的 JSON`)
  }
}
async function onGenerateSecret() {
  generating.value = true
  try {
    const res: any = await authApi.generateTotpSecret()
    values['security.totpSecret'] = res?.secret || ''
    showSecret.value = true
    ElMessage.success('密钥已生成，点击「保存配置」后生效')
  } finally {
    generating.value = false
  }
}
async function save() {
  const keys = dirtyKeys.value
  if (!keys.length) return
  values['ai.prompts'] = { ...aiPrompts }
  const items = keys.map(key => ({ key, value: values[key] }))
  saving.value = true
  try {
    await settingApi.update(items)
    const next = { ...original.value }
    for (const k of keys) next[k] = deepClone(values[k])
    original.value = next
    ElMessage.success(`已保存 ${items.length} 项配置`)
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.form-tip { color: #9ca3af; font-size: 12px; margin-top: 4px; line-height: 1.5; }
.secret-row { display: flex; gap: 8px; width: 100%; }
.secret-row .el-input { flex: 1; }
.group-title { font-size: 15px; font-weight: 600; margin: 8px 0 12px; padding-left: 10px; border-left: 3px solid #6366f1; }
.avatar-row { display: flex; gap: 10px; align-items: center; width: 100%; }
.social-row { display: flex; gap: 10px; align-items: center; margin-bottom: 10px; }
.theme-color-row { display: flex; gap: 12px; align-items: center; }
.theme-color-val { font-family: monospace; color: #6b7280; font-size: 13px; }
.nav-quick-row { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; flex-wrap: wrap; }
.nav-quick-label { color: #6b7280; font-size: 13px; }
.nav-item-row { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.nav-item-sort { display: flex; flex-direction: column; }
.nav-item-sort .el-button { padding: 0; height: 18px; line-height: 1; min-height: 18px; }
.ai-row { display: flex; gap: 16px; align-items: flex-start; }
.ai-row .el-form-item { margin-bottom: 18px; }
.ai-test-row { display: flex; align-items: center; gap: 12px; margin-bottom: 24px; flex-wrap: wrap; }
.ai-test-msg { font-size: 13px; }
.ai-test-msg.ok { color: #10b981; }
.ai-test-msg.err { color: #ef4444; }
.prompt-block { margin-bottom: 16px; }
.prompt-label { font-size: 13px; font-weight: 600; margin-bottom: 6px; color: #374151; }
.prompt-key { color: #9ca3af; font-weight: 400; font-size: 12px; }
.login-bg-preview { width: 88px; height: 50px; border-radius: 6px; overflow: hidden; border: 1px solid #e4e7ed; flex-shrink: 0; background: #f5f7fa; }
.login-bg-preview img { width: 100%; height: 100%; object-fit: cover; display: block; }
.totp-bind-block { margin: 4px 0 18px; padding: 16px; background: #f5f7fa; border: 1px solid #ebeef5; border-radius: 10px; }
.totp-bind-row { display: flex; gap: 20px; align-items: flex-start; flex-wrap: wrap; }
.totp-qr-box { width: 160px; height: 160px; flex-shrink: 0; background: #fff; border: 1px solid #e4e7ed; border-radius: 8px; display: flex; align-items: center; justify-content: center; padding: 10px; }
.totp-qr-img { width: 100%; height: 100%; object-fit: contain; display: block; }
.totp-bind-info { flex: 1; min-width: 220px; }
.totp-param { font-size: 13px; color: #6b7280; margin-bottom: 10px; font-family: 'Courier New', monospace; }
.totp-url { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.totp-url-text { font-size: 12px; color: #6b7280; word-break: break-all; flex: 1; font-family: monospace; }
.qr-toggle-row { margin-top: 6px; }
.totp-warn { margin-bottom: 14px; }
</style>