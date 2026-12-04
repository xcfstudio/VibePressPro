import { Injectable, NotFoundException, ForbiddenException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like, In } from 'typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { randomBytes } from 'crypto';
import { Link, LinkGroup, Page, AuditLog, Banner, Message } from '../../entities/misc.entity';
import { Notification, Subscriber, SensitiveWord } from '../../entities/notification.entity';
import { Post } from '../../entities/post.entity';
import { sanitizeHtmlContent } from '../../common/content.util';
import { paginate } from '../../common/pagination.dto';
import { CacheService } from '../../common/redis/cache.service';
import { SettingService } from '../setting/setting.service';
import { AiService, ModerateResult } from '../ai/ai.service';
import { AiAuditService } from '../ai-audit/ai-audit.service';

@Injectable()
export class MiscService {
  private logger = new Logger('MiscService');
  /** AI 审核硬超时（毫秒）：外层兜底，防止模型卡死导致留言永久停在审核中 */
  private readonly moderateTimeoutMs = 20000;
  constructor(
    @InjectRepository(Link) private links: Repository<Link>,
    @InjectRepository(LinkGroup) private linkGroups: Repository<LinkGroup>,
    @InjectRepository(Page) private pages: Repository<Page>,
    @InjectRepository(Notification) private notifications: Repository<Notification>,
    @InjectRepository(Subscriber) private subscribers: Repository<Subscriber>,
    @InjectRepository(AuditLog) private audits: Repository<AuditLog>,
    @InjectRepository(Post) private posts: Repository<Post>,
    @InjectRepository(SensitiveWord) private sensitiveWords: Repository<SensitiveWord>,
    @InjectRepository(Banner) private banners: Repository<Banner>,
    @InjectRepository(Message) private messages: Repository<Message>,
    private settings: SettingService,
    private ai: AiService,
    private aiAudit: AiAuditService,
    private cache: CacheService,
  ) {}

  // Link
  async listLinks() {
    return this.cache.getOrSet('link:list', this.cache.ttl.long, async () => {
      const groups = await this.linkGroups.find({ order: { sort: 'ASC', id: 'ASC' } });
      const allLinks = await this.links.find({ where: { isActive: true }, order: { sort: 'ASC', id: 'ASC' } });
      const groupMap = new Map<number, Link[]>();
      const ungrouped: Link[] = [];
      for (const l of allLinks) {
        if (l.groupId) {
          const arr = groupMap.get(l.groupId) || [];
          arr.push(l);
          groupMap.set(l.groupId, arr);
        } else {
          ungrouped.push(l);
        }
      }
      return {
        groups: groups.map(g => ({ id: g.id, name: g.name, sort: g.sort, links: groupMap.get(g.id) || [] })),
        ungrouped,
      };
    });
  }
  async saveLink(dto: Partial<Link>, id?: number) {
    let saved: Link;
    if (id) { const l = await this.links.findOne({ where: { id } }); if (!l) throw new NotFoundException('友链不存在'); Object.assign(l, dto); saved = await this.links.save(l); }
    else saved = await this.links.save(this.links.create(dto));
    await this.cache.del('link:list');
    await this.cache.del('link:groups');
    return saved;
  }
  async removeLink(id: number) {
    await this.links.softDelete(id);
    await this.cache.del('link:list');
    await this.cache.del('link:groups');
    return { success: true };
  }

  // LinkGroup
  async listGroups() {
    return this.cache.getOrSet('link:groups', this.cache.ttl.long, async () => {
      return this.linkGroups.find({ order: { sort: 'ASC', id: 'ASC' } });
    });
  }
  async saveGroup(dto: Partial<LinkGroup>, id?: number) {
    let saved: LinkGroup;
    if (id) { const g = await this.linkGroups.findOne({ where: { id } }); if (!g) throw new NotFoundException('分组不存在'); Object.assign(g, dto); saved = await this.linkGroups.save(g); }
    else saved = await this.linkGroups.save(this.linkGroups.create(dto));
    await this.cache.del('link:list');
    await this.cache.del('link:groups');
    return saved;
  }
  async removeGroup(id: number) {
    await this.linkGroups.delete(id);
    await this.cache.del('link:list');
    await this.cache.del('link:groups');
    return { success: true };
  }
  async sortGroups(orders: Array<{ id: number; sort: number }>) {
    for (const o of orders) {
      await this.linkGroups.update(o.id, { sort: o.sort });
    }
    await this.cache.del('link:list');
    await this.cache.del('link:groups');
    return { success: true };
  }
  async sortLinks(orders: Array<{ id: number; sort: number; groupId?: number | null }>) {
    for (const o of orders) {
      const groupId = o.groupId !== undefined ? (o.groupId || null) : undefined;
      if (groupId === undefined) {
        await this.links.query('UPDATE link SET sort = $1 WHERE id = $2', [o.sort, o.id]);
      } else {
        await this.links.query('UPDATE link SET sort = $1, "groupId" = $2 WHERE id = $3', [o.sort, groupId, o.id]);
      }
    }
    await this.cache.del('link:list');
    await this.cache.del('link:groups');
    return { success: true };
  }

  // Page
  async listPages() {
    return this.cache.getOrSet('page:list', this.cache.ttl.long, () => this.pages.find({ where: { isPublished: true } }));
  }
  async pageBySlug(slug: string) {
    return this.cache.getOrSet(`page:detail:${slug}`, this.cache.ttl.long, async () => {
      const p = await this.pages.findOne({ where: { slug } });
      if (!p) throw new NotFoundException('页面不存在');
      return p;
    });
  }
  async savePage(dto: Partial<Page> & { contentHtml?: string }, id?: number) {
    // 单页为管理员写入的独立 HTML 文档，原样存储；SSR 端以沙箱 iframe 渲染，
    // 由浏览器 sandbox 隔离脚本与样式，故不复用面向用户正文的 XSS 白名单清洗
    let saved: Page;
    let oldSlug: string | undefined;
    if (id) {
      const p = await this.pages.findOne({ where: { id } });
      if (!p) throw new NotFoundException('页面不存在');
      oldSlug = p.slug;
      Object.assign(p, dto);
      saved = await this.pages.save(p);
    } else {
      saved = await this.pages.save(this.pages.create(dto));
    }
    await this.cache.del('page:list');
    const slugs = new Set<string>();
    if (oldSlug) slugs.add(oldSlug);
    if (saved.slug) slugs.add(saved.slug);
    await Promise.all([...slugs].map((s) => this.cache.del(`page:detail:${s}`)));
    return saved;
  }
  async removePage(id: number) {
    const p = await this.pages.findOne({ where: { id } });
    await this.pages.softDelete(id);
    await this.cache.del('page:list');
    if (p?.slug) await this.cache.del(`page:detail:${p.slug}`);
    return { success: true };
  }
  async allPages() { return this.pages.find(); }

  // Notification
  async myNotifications(userId: number, page = 1, pageSize = 20) {
    const [list, total] = await this.notifications.findAndCount({
      where: { userId }, order: { createdAt: 'DESC' },
      skip: (page - 1) * pageSize, take: pageSize,
    });
    return paginate(list, total, page, pageSize);
  }
  async markRead(id: number, userId: number) {
    const n = await this.notifications.findOne({ where: { id, userId } });
    if (!n) throw new NotFoundException('通知不存在');
    n.isRead = true;
    await this.notifications.save(n);
    return { success: true };
  }

  // Subscribe
  async subscribe(email: string) {
    let s = await this.subscribers.findOne({ where: { email } });
    if (s && s.status === 'active') return { success: true, message: '已订阅' };
    const token = randomBytes(24).toString('hex');
    if (s) { s.status = 'active'; s.token = token; await this.subscribers.save(s); }
    else await this.subscribers.save(this.subscribers.create({ email, token }));
    return { success: true, message: '订阅成功' };
  }
  async unsubscribe(token: string) {
    const s = await this.subscribers.findOne({ where: { token } });
    if (!s) throw new NotFoundException('订阅记录不存在');
    s.status = 'unsubscribed';
    await this.subscribers.save(s);
    return { success: true };
  }

  // RSS
  async rssXml() {
    return this.cache.getOrSet('feed:rss', this.cache.ttl.long, async () => {
      const posts = await this.posts.find({
        where: { status: 'published', visibility: 'public' },
        order: { publishedAt: 'DESC' }, take: 20,
      });
      const siteName = (await this.settings.get('site.name', 'VibePress')) as string;
      const siteUrl = (await this.settings.get('site.url', 'http://localhost:3000')) as string;
      const items = posts.map((p) => `
      <item>
        <title><![CDATA[${p.title}]]></title>
        <link>${siteUrl}/post/${p.slug}</link>
        <guid>${siteUrl}/post/${p.slug}</guid>
        <pubDate>${(p.publishedAt || p.createdAt).toUTCString()}</pubDate>
        <description><![CDATA[${p.summary}]]></description>
      </item>`).join('');
      return `<?xml version="1.0" encoding="UTF-8"?>
  <rss version="2.0"><channel>
    <title>${siteName}</title><link>${siteUrl}</link><description>${siteName} RSS</description>${items}
  </channel></rss>`;
    });
  }

  // Audit
  async audit(operatorId: number | null, operatorName: string, action: string, target: string, detail: any, ip: string) {
    await this.audits.save(this.audits.create({ operatorId, operatorName, action, target, detail, ip }));
  }
  async auditList(page = 1, pageSize = 20) {
    const [list, total] = await this.audits.findAndCount({ order: { createdAt: 'DESC' }, skip: (page - 1) * pageSize, take: pageSize });
    return paginate(list, total, page, pageSize);
  }

  // Sensitive words
  async listSensitive(page = 1, pageSize = 20, keyword = '') {
    const skip = (page - 1) * pageSize;
    const where = keyword ? { word: Like(`%${keyword}%`) } : {};
    const [list, total] = await this.sensitiveWords.findAndCount({
      where,
      order: { id: 'DESC' },
      skip,
      take: pageSize,
    });
    return paginate(list, total, page, pageSize);
  }
  async saveSensitive(word: string, level?: number) {
    return this.sensitiveWords.save(this.sensitiveWords.create({ word, level: level ?? 1 }));
  }
  async batchSaveSensitive(words: Array<{ word: string; level?: number }>) {
    const seen = new Set<string>();
    const unique: Array<{ word: string; level: number }> = [];
    for (const w of words || []) {
      const key = (w.word || '').trim();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      unique.push({ word: key, level: w.level ?? 1 });
    }
    if (!unique.length) return { added: 0, skipped: 0, total: 0 };
    const existing = await this.sensitiveWords.find({ where: { word: In([...seen]) } });
    const existingSet = new Set(existing.map((e) => e.word));
    const toInsert = unique.filter((w) => !existingSet.has(w.word));
    if (!toInsert.length) return { added: 0, skipped: unique.length, total: unique.length };
    const entities = toInsert.map((w) => this.sensitiveWords.create({ word: w.word, level: w.level }));
    await this.sensitiveWords.save(entities);
    return { added: toInsert.length, skipped: unique.length - toInsert.length, total: unique.length };
  }
  async removeSensitive(id: number) { await this.sensitiveWords.delete(id); return { success: true }; }

  // Banner
  async listBanners() {
    return this.cache.getOrSet('banner:list', this.cache.ttl.long, async () => {
      return this.banners.find({ where: { isActive: true }, order: { sort: 'ASC', id: 'ASC' } });
    });
  }
  async allBanners() {
    return this.banners.find({ order: { sort: 'ASC', id: 'ASC' } });
  }
  async saveBanner(dto: Partial<Banner>, id?: number) {
    let saved: Banner;
    if (id) {
      const b = await this.banners.findOne({ where: { id } });
      if (!b) throw new NotFoundException('轮播图不存在');
      Object.assign(b, dto);
      saved = await this.banners.save(b);
    } else {
      saved = await this.banners.save(this.banners.create(dto));
    }
    await this.cache.del('banner:list');
    return saved;
  }
  async removeBanner(id: number) {
    await this.banners.delete(id);
    await this.cache.del('banner:list');
    return { success: true };
  }
  async sortBanners(orders: Array<{ id: number; sort: number }>) {
    for (const o of orders) {
      await this.banners.update(o.id, { sort: o.sort });
    }
    await this.cache.del('banner:list');
    return { success: true };
  }

  // Message (留言板)
  async listMessages(page = 1, pageSize = 10) {
    return this.cache.getOrSet(`message:list:${CacheService.hash({ page, pageSize })}`, this.cache.ttl.short, async () => {
      const [list, total] = await this.messages.findAndCount({
        where: { status: 'approved' },
        order: { createdAt: 'DESC' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      });
      return paginate(list, total, page, pageSize);
    });
  }

  async allMessages(page = 1, pageSize = 20, status?: string) {
    const where: any = {};
    if (status) where.status = status;
    const [list, total] = await this.messages.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return paginate(list, total, page, pageSize);
  }

  async createMessage(dto: { authorName?: string; authorEmail?: string; content: string }, ip: string, agent: string) {
    let content = String(dto.content || '').trim();
    if (!content) throw new NotFoundException('留言内容不能为空');
    content = sanitizeHtmlContent(content);

    const [enabled, autoApprove, aiModerate] = await Promise.all([
      this.settings.get('message.enabled', true),
      this.settings.get('message.autoApprove', true),
      this.settings.get('message.aiModerate', false),
    ]);
    if (enabled === false) throw new ForbiddenException('留言板已关闭');
    const words = await this.sensitiveWords.find({ take: 500 });
    const wordList = words.map((w) => w.word).filter(Boolean);
    const hasSensitive = wordList.some((w) => content.includes(w));
    if (hasSensitive) {
      for (const w of wordList) content = content.split(w).join('***');
    }

    // 命中敏感词：直接转人工并打码，不走 AI（与原行为一致，更严格）
    let status: 'pending' | 'approved';
    let aiStatus: Message['aiStatus'] = 'skipped';
    if (hasSensitive) {
      status = 'pending';
    } else if (aiModerate) {
      // 方案 A：先公开放行，AI 异步审核；不通过/无法判定时再撤回为待审
      status = 'approved';
      aiStatus = 'pending';
    } else {
      status = autoApprove ? 'approved' : 'pending';
    }

    const msg = this.messages.create({
      authorName: dto.authorName?.trim() || '匿名用户',
      authorEmail: dto.authorEmail?.trim() || '',
      content,
      status,
      aiStatus,
      ip,
      agent,
    });
    const saved = await this.messages.save(msg);
    await this.cache.delByPrefix('message:list:');
    if (aiModerate && !hasSensitive) {
      void this.moderateMessageAsync(saved);
    }
    return {
      id: saved.id,
      status: saved.status,
      aiStatus: saved.aiStatus,
      message: saved.status === 'approved' ? '留言已发布' : '留言已提交，等待审核',
    };
  }

  async reviewMessage(id: number, status: 'approved' | 'rejected') {
    const m = await this.messages.findOne({ where: { id } });
    if (!m) throw new NotFoundException('留言不存在');
    m.status = status;
    m.aiStatus = 'skipped';
    await this.messages.save(m);
    await this.cache.delByPrefix('message:list:');
    return { success: true, status };
  }

  async batchReviewMessages(ids: number[], status: 'approved' | 'rejected') {
    await this.messages.update(ids, { status, aiStatus: 'skipped' });
    await this.cache.delByPrefix('message:list:');
    return { success: true, count: ids.length };
  }

  async removeMessage(id: number) {
    await this.messages.softDelete(id);
    await this.cache.delByPrefix('message:list:');
    return { success: true };
  }

  /** 异步 AI 审核：通过则标记 approved；不通过/失败则撤回为 pending 转人工。全程不抛错。 */
  private async moderateMessageAsync(message: Message) {
    try {
      let result: ModerateResult | null = null;
      try {
        result = await Promise.race([
          this.ai.moderateComment(message.content),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('AI 审核超时')), this.moderateTimeoutMs),
          ),
        ]);
      } catch (e: any) {
        this.logger.warn(`AI 审核失败/超时，留言 ${message.id} 转人工: ${e?.message}`);
        await this.messages.update(message.id, { status: 'pending', aiStatus: 'failed' });
        await this.aiAudit.record({
          targetType: 'message', targetId: message.id,
          authorName: message.authorName || '', content: message.content,
          aiStatus: 'failed', reason: e?.message || 'AI 审核异常',
        });
        return;
      }
      if (result && result.approved === true) {
        await this.messages.update(message.id, { aiStatus: 'approved' });
        this.logger.log(`AI 审核通过留言 ${message.id}`);
      } else {
        const reason = result?.reason || '无法判定';
        await this.messages.update(message.id, { status: 'pending', aiStatus: 'rejected' });
        this.logger.log(`AI 审核撤回留言 ${message.id}: ${reason}`);
        await this.aiAudit.record({
          targetType: 'message', targetId: message.id,
          authorName: message.authorName || '', content: message.content,
          aiStatus: 'rejected', reason,
        });
      }
    } catch (e) {
      this.logger.error(`AI 审核异步任务异常 留言 ${message.id}`, e);
    }
  }

  /** 兜底：进程崩溃导致审核任务丢失时，把卡在 pending 超过 60s 的留言转人工 */
  @Cron(CronExpression.EVERY_MINUTE)
  async recoverStaleMessageModerations() {
    try {
      const stale = await this.messages.createQueryBuilder('m')
        .where('m.aiStatus = :s', { s: 'pending' })
        .andWhere('m.createdAt < :t', { t: new Date(Date.now() - 60_000) })
        .getMany();
      if (!stale.length) return;
      const ids = stale.map((m) => m.id);
      await this.messages.update(ids, { status: 'pending', aiStatus: 'failed' });
      for (const m of stale) {
        await this.aiAudit.record({
          targetType: 'message', targetId: m.id,
          authorName: m.authorName || '', content: m.content,
          aiStatus: 'failed', reason: '审核任务异常丢失，已转人工复核',
        });
      }
      this.logger.warn(`兜底：${ids.length} 条留言审核超时未完成，已转人工: ${ids.join(',')}`);
    } catch (e) {
      this.logger.error('留言审核兜底任务失败', e);
    }
  }
}