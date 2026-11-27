import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { SettingService } from '../setting/setting.service';
import { htmlToMarkdown } from '../../common/content.util';

export interface AiConfig {
  enabled: boolean;
  provider: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  timeout: number;
  temperature: number;
  allowThink: boolean;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatResult {
  content: string;
  reasoning: string;
  usage?: any;
}

export interface ModerateResult {
  approved: boolean | null;
  reason: string;
  confidence: 'high' | 'medium' | 'low' | 'none';
  raw: string;
}

/** 剥离推理过程：兼容独立字段之外的内嵌形式（<think>/<reasoning> 标签、```thinking 代码块） */
function stripThinking(content: string): string {
  if (!content) return '';
  let out = content.replace(/<(think|reasoning)>[\s\S]*?<\/\1>/gi, '');
  out = out.replace(/```(?:thinking|reasoning)[\s\S]*?```/gi, '');
  return out.trim();
}

@Injectable()
export class AiService {
  private logger = new Logger('AiService');
  /** 流式生成的最小空闲超时（毫秒）：至少容忍这么久无新数据，防止慢速模型/长文被误杀 */
  private readonly streamIdleMinMs = 60000;

  constructor(private settings: SettingService) {}

  async getConfig(): Promise<AiConfig> {
    return {
      enabled: await this.settings.get('ai.enabled', false),
      provider: await this.settings.get('ai.provider', ''),
      baseUrl: (await this.settings.get('ai.baseUrl', '') || '').trim(),
      apiKey: await this.settings.get('ai.apiKey', ''),
      model: (await this.settings.get('ai.model', '') || '').trim(),
      timeout: Number(await this.settings.get('ai.timeout', 30000)) || 30000,
      temperature: Number(await this.settings.get('ai.temperature', 0.3)) || 0.3,
      allowThink: Boolean(await this.settings.get('ai.allowThink', false)),
    };
  }

  /** 从 message/delta 对象中提取推理文本（兼容 reasoning / reasoning_content / thinking 三种字段，Ollama 原生用 thinking） */
  private reasoningText(msg: any): string {
    const v = msg?.reasoning ?? msg?.reasoning_content ?? msg?.thinking;
    return typeof v === 'string' ? v : '';
  }

  private ensureReady(cfg: AiConfig) {
    if (!cfg.enabled) throw new BadRequestException('AI 功能未启用');
    if (!cfg.baseUrl) throw new BadRequestException('未配置 AI 接口地址');
    if (!cfg.model) throw new BadRequestException('未配置 AI 模型');
  }

  async renderTemplate(scene: string, vars: Record<string, any> = {}): Promise<string> {
    const prompts = (await this.settings.get('ai.prompts', {})) as Record<string, string>;
    let tpl = prompts?.[scene] || '';
    for (const [k, v] of Object.entries(vars)) {
      tpl = tpl.split(`{{${k}}}`).join(String(v ?? ''));
    }
    return tpl;
  }

  private buildHeaders(cfg: AiConfig, json = true): Record<string, string> {
    const headers: Record<string, string> = {};
    if (json) headers['Content-Type'] = 'application/json';
    if (cfg.apiKey) headers['Authorization'] = `Bearer ${cfg.apiKey}`;
    return headers;
  }

  private endpoint(cfg: AiConfig, path: string): string {
    return `${cfg.baseUrl.replace(/\/+$/, '')}${path}`;
  }

  /** 是否为本地 Ollama：其 /v1 兼容层会忽略 think 参数，需走原生 /api/chat 才能关闭推理 */
  private isOllama(cfg: AiConfig): boolean {
    const p = (cfg.provider || '').toLowerCase();
    const u = (cfg.baseUrl || '').toLowerCase();
    return p === 'ollama' || u.includes('11434') || u.includes('ollama');
  }

  /** Ollama 原生接口地址：剥离用户可能填写的 /v1 后缀 */
  private nativeBase(cfg: AiConfig): string {
    let base = (cfg.baseUrl || '').replace(/\/+$/, '');
    if (base.endsWith('/v1')) base = base.slice(0, -3);
    return `${base}/api/chat`;
  }

  /** 流式场景的空闲超时：每收到数据就重置，只有连续 idleMs 无新内容才中断，避免长文章被固定挂钟超时截断 */
  private withIdleTimeout(ctrl: AbortController, idleMs: number) {
    let timer: NodeJS.Timeout | null = null;
    let timedOut = false;
    const reset = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, idleMs);
    };
    reset();
    return {
      reset,
      stop: () => { if (timer) { clearTimeout(timer); timer = null; } },
      didTimeout: () => timedOut,
    };
  }

  /** 非流式对话 */
  async chat(messages: ChatMessage[], opts: { maxTokens?: number; json?: boolean } = {}): Promise<ChatResult> {
    const cfg = await this.getConfig();
    this.ensureReady(cfg);
    return this.dispatchChat(cfg, messages, opts);
  }

  /** 底层调度：绕过 enabled 校验，供测试连接等场景使用 */
  private dispatchChat(cfg: AiConfig, messages: ChatMessage[], opts: { maxTokens?: number; json?: boolean }): Promise<ChatResult> {
    return this.isOllama(cfg)
      ? this.chatOllama(cfg, messages, opts)
      : this.chatOpenAI(cfg, messages, opts);
  }

  private async chatOpenAI(cfg: AiConfig, messages: ChatMessage[], opts: { maxTokens?: number; json?: boolean }): Promise<ChatResult> {
    const body: any = {
      model: cfg.model,
      messages,
      temperature: cfg.temperature,
      stream: false,
    };
    if (opts.maxTokens) body.max_tokens = opts.maxTokens;
    if (opts.json) body.response_format = { type: 'json_object' };

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), cfg.timeout);
    try {
      const resp = await fetch(this.endpoint(cfg, '/chat/completions'), {
        method: 'POST',
        headers: this.buildHeaders(cfg),
        body: JSON.stringify(body),
        signal: ctrl.signal,
      } as any);
      if (!resp.ok) {
        const text = await resp.text().catch(() => '');
        throw new Error(`HTTP ${resp.status}: ${text.slice(0, 300)}`);
      }
      const data = await resp.json();
      const msg = data?.choices?.[0]?.message || {};
      const content = stripThinking(typeof msg.content === 'string' ? msg.content : '');
      const reasoning = this.reasoningText(msg);
      return { content, reasoning, usage: data.usage };
    } finally {
      clearTimeout(timer);
    }
  }

  /** Ollama 原生 /api/chat：think 由配置控制；关闭推理可显著提速，开启则模型先思考再输出正文 */
  private async chatOllama(cfg: AiConfig, messages: ChatMessage[], opts: { maxTokens?: number; json?: boolean }): Promise<ChatResult> {
    const options: any = { temperature: cfg.temperature };
    if (opts.maxTokens) options.num_predict = opts.maxTokens;
    const body: any = { model: cfg.model, messages, stream: false, think: !!cfg.allowThink, options };

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), cfg.timeout);
    try {
      const resp = await fetch(this.nativeBase(cfg), {
        method: 'POST',
        headers: this.buildHeaders(cfg),
        body: JSON.stringify(body),
        signal: ctrl.signal,
      } as any);
      if (!resp.ok) {
        const text = await resp.text().catch(() => '');
        throw new Error(`HTTP ${resp.status}: ${text.slice(0, 300)}`);
      }
      const data = await resp.json();
      const msg = data?.message || {};
      const content = stripThinking(typeof msg.content === 'string' ? msg.content : '');
      const reasoning = this.reasoningText(msg);
      return {
        content,
        reasoning,
        usage: { prompt_tokens: data.prompt_eval_count, completion_tokens: data.eval_count },
      };
    } finally {
      clearTimeout(timer);
    }
  }

  /** 流式对话：onContent 接收正文片段，onThinking 接收推理片段（均已剥离互相污染）；返回完整正文 */
  async chatStream(
    messages: ChatMessage[],
    onContent: (text: string) => void,
    opts: { signal?: AbortSignal; onThinking?: (text: string) => void } = {},
  ): Promise<string> {
    const cfg = await this.getConfig();
    this.ensureReady(cfg);
    return this.isOllama(cfg)
      ? this.chatStreamOllama(cfg, messages, onContent, opts)
      : this.chatStreamOpenAI(cfg, messages, onContent, opts);
  }

  private async chatStreamOpenAI(
    cfg: AiConfig,
    messages: ChatMessage[],
    onContent: (text: string) => void,
    opts: { signal?: AbortSignal; onThinking?: (text: string) => void },
  ): Promise<string> {
    const body = { model: cfg.model, messages, temperature: cfg.temperature, stream: true };
    const ctrl = new AbortController();
    const idle = this.withIdleTimeout(ctrl, Math.max(cfg.timeout || 30000, this.streamIdleMinMs));
    const onUserAbort = () => ctrl.abort();
    opts.signal?.addEventListener('abort', onUserAbort);
    let full = '';
    try {
      const resp = await fetch(this.endpoint(cfg, '/chat/completions'), {
        method: 'POST',
        headers: this.buildHeaders(cfg),
        body: JSON.stringify(body),
        signal: ctrl.signal,
      } as any);
      if (!resp.ok) {
        const text = await resp.text().catch(() => '');
        throw new Error(`HTTP ${resp.status}: ${text.slice(0, 300)}`);
      }
      const reader = (resp.body as any).getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        idle.reset();
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payload = trimmed.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;
          try {
            const obj = JSON.parse(payload);
            const delta = obj?.choices?.[0]?.delta || {};
            const think = this.reasoningText(delta);
            if (think) opts.onThinking?.(think);
            const piece = typeof delta.content === 'string' ? delta.content : '';
            if (piece) {
              full += piece;
              onContent(piece);
            }
          } catch {
            /* 忽略非 JSON 行 */
          }
        }
      }
      return stripThinking(full);
    } catch (e) {
      return this.resolveStreamError(e, opts, idle, full);
    } finally {
      idle.stop();
      opts.signal?.removeEventListener('abort', onUserAbort);
    }
  }

  /** Ollama 原生流式：NDJSON（每行一个 JSON 对象，无 data: 前缀）；think 由配置控制，推理片段走 onThinking */
  private async chatStreamOllama(
    cfg: AiConfig,
    messages: ChatMessage[],
    onContent: (text: string) => void,
    opts: { signal?: AbortSignal; onThinking?: (text: string) => void },
  ): Promise<string> {
    const body = { model: cfg.model, messages, stream: true, think: !!cfg.allowThink, options: { temperature: cfg.temperature } };
    const ctrl = new AbortController();
    const idle = this.withIdleTimeout(ctrl, Math.max(cfg.timeout || 30000, this.streamIdleMinMs));
    const onUserAbort = () => ctrl.abort();
    opts.signal?.addEventListener('abort', onUserAbort);
    let full = '';
    try {
      const resp = await fetch(this.nativeBase(cfg), {
        method: 'POST',
        headers: this.buildHeaders(cfg),
        body: JSON.stringify(body),
        signal: ctrl.signal,
      } as any);
      if (!resp.ok) {
        const text = await resp.text().catch(() => '');
        throw new Error(`HTTP ${resp.status}: ${text.slice(0, 300)}`);
      }
      const reader = (resp.body as any).getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        idle.reset();
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          try {
            const obj = JSON.parse(trimmed);
            const think = this.reasoningText(obj?.message);
            if (think) opts.onThinking?.(think);
            const piece = typeof obj?.message?.content === 'string' ? obj.message.content : '';
            if (piece) {
              full += piece;
              onContent(piece);
            }
          } catch {
            /* 忽略非 JSON 行 */
          }
        }
      }
      return stripThinking(full);
    } catch (e) {
      return this.resolveStreamError(e, opts, idle, full);
    } finally {
      idle.stop();
      opts.signal?.removeEventListener('abort', onUserAbort);
    }
  }

  /** 统一处理流式异常：用户停止/客户端断开正常收尾；空闲超时给出友好提示；其余原样抛出 */
  private resolveStreamError(
    e: any,
    opts: { signal?: AbortSignal },
    idle: { didTimeout: () => boolean },
    full: string,
  ): string {
    if (opts.signal?.aborted) return stripThinking(full);
    if (idle.didTimeout() || e?.name === 'AbortError' || /aborted/i.test(e?.message || '')) {
      throw new Error('AI 生成超时：长时间未收到新内容，已中断。请检查模型状态，或在「AI 设置」中调大「超时」后重试。');
    }
    throw e;
  }

  async testConnection(): Promise<{ ok: boolean; latency: number; error?: string; model?: string }> {
    const cfg = await this.getConfig();
    if (!cfg.baseUrl) return { ok: false, latency: 0, error: '未配置接口地址' };
    if (!cfg.model) return { ok: false, latency: 0, error: '未配置模型' };
    const start = Date.now();
    try {
      await this.dispatchChat(cfg, [{ role: 'user', content: 'hi' }], { maxTokens: 1 });
      return { ok: true, latency: Date.now() - start, model: cfg.model };
    } catch (e: any) {
      return { ok: false, latency: Date.now() - start, error: e?.message || String(e) };
    }
  }

  private truncate(text: string, max = 4000): string {
    const t = String(text || '');
    return t.length > max ? t.slice(0, max) : t;
  }

  async generateSummary(title: string, contentHtml: string): Promise<string> {
    const content = this.truncate(htmlToMarkdown(contentHtml || ''));
    const prompt = await this.renderTemplate('postSummary', { title: title || '', content });
    const { content: out } = await this.chat([{ role: 'user', content: prompt }]);
    return out;
  }

  async generateSeo(scene: 'title' | 'description', title: string, contentHtml: string): Promise<string> {
    const content = this.truncate(htmlToMarkdown(contentHtml || ''));
    const sceneKey = scene === 'title' ? 'seoTitle' : 'seoDescription';
    const prompt = await this.renderTemplate(sceneKey, { title: title || '', content });
    const { content: out } = await this.chat([{ role: 'user', content: prompt }]);
    return out;
  }

  async write(promptText: string): Promise<string> {
    const prompt = await this.renderTemplate('postWrite', { prompt: promptText || '' });
    const { content } = await this.chat([{ role: 'user', content: prompt }]);
    return content;
  }

  async polish(contentHtml: string, instruction = ''): Promise<string> {
    const md = this.truncate(htmlToMarkdown(contentHtml || ''), 8000);
    const prompt = await this.renderTemplate('postPolish', { content: md, instruction: instruction || '无' });
    const { content } = await this.chat([{ role: 'user', content: prompt }]);
    return content;
  }

  async writeStream(
    promptText: string,
    onContent: (text: string) => void,
    signal?: AbortSignal,
    onThinking?: (text: string) => void,
  ): Promise<string> {
    const prompt = await this.renderTemplate('postWrite', { prompt: promptText || '' });
    return this.chatStream([{ role: 'user', content: prompt }], onContent, { signal, onThinking });
  }

  async polishStream(
    contentHtml: string,
    instruction: string,
    onContent: (text: string) => void,
    signal?: AbortSignal,
    onThinking?: (text: string) => void,
  ): Promise<string> {
    const md = this.truncate(htmlToMarkdown(contentHtml || ''), 8000);
    const prompt = await this.renderTemplate('postPolish', { content: md, instruction: instruction || '无' });
    return this.chatStream([{ role: 'user', content: prompt }], onContent, { signal, onThinking });
  }

  /** 评论审核：多层解析，无法判定时 approved=null（调用方应转人工） */
  async moderateComment(content: string): Promise<ModerateResult> {
    const prompt = await this.renderTemplate('commentModerate', { comment: content || '' });
    let raw = '';
    try {
      const { content: out } = await this.chat([{ role: 'user', content: prompt }], { json: true });
      raw = out;
    } catch (e) {
      this.logger.warn(`AI 审核调用失败，降级为人工: ${e?.message}`);
      return { approved: null, reason: 'AI 调用失败', confidence: 'none', raw: '' };
    }
    return this.parseModerate(raw);
  }

  parseModerate(raw: string): ModerateResult {
    const text = (raw || '').trim();
    if (!text) return { approved: null, reason: '空输出', confidence: 'none', raw };

    // 策略1：全文 JSON
    try {
      const obj = JSON.parse(text);
      if (obj && typeof obj.approved === 'boolean') {
        return { approved: obj.approved, reason: String(obj.reason || ''), confidence: 'high', raw };
      }
    } catch { /* 继续 */ }

    // 策略2：```json 代码块
    const block = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (block) {
      try {
        const obj = JSON.parse(block[1]);
        if (obj && typeof obj.approved === 'boolean') {
          return { approved: obj.approved, reason: String(obj.reason || ''), confidence: 'high', raw };
        }
      } catch { /* 继续 */ }
    }

    // 策略3：宽松正则提取 approved
    const mApproved = text.match(/"(?:approved|approve|pass)"\s*:\s*(true|false)/i)
      || text.match(/\b(?:approved|approve|pass)\b\s*[:=]\s*(true|false)/i);
    if (mApproved) {
      const approved = /true/i.test(mApproved[1]);
      const mReason = text.match(/"reason"\s*:\s*"((?:[^"\\]|\\.)*)"/i);
      return {
        approved,
        reason: mReason ? mReason[1].replace(/\\"/g, '"') : '',
        confidence: 'medium',
        raw,
      };
    }

    // 策略4：自然语言关键词兜底
    const deny = /不通过|拒绝|违规|广告|垃圾|辱骂|色情|敏感|reject|spam|violation|blocked|denied/i;
    const allow = /通过|批准|正常|放行|approve|passed?|ok\b|allow/i;
    const isDeny = deny.test(text);
    const isAllow = allow.test(text);
    if (isDeny && !isAllow) return { approved: false, reason: text.slice(0, 100), confidence: 'low', raw };
    if (isAllow && !isDeny) return { approved: true, reason: text.slice(0, 100), confidence: 'low', raw };

    // 无法判定 → 转人工
    return { approved: null, reason: '无法判定 AI 输出', confidence: 'none', raw };
  }
}