import { Injectable, NotFoundException, ForbiddenException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Comment } from '../../entities/comment.entity';
import { Notification } from '../../entities/notification.entity';
import { Setting } from '../../entities/setting.entity';
import { SensitiveWord } from '../../entities/notification.entity';
import { User } from '../../entities/user.entity';
import { paginate } from '../../common/pagination.dto';
import { sanitizeHtmlContent } from '../../common/content.util';
import { AiService, ModerateResult } from '../ai/ai.service';
import { AiAuditService } from '../ai-audit/ai-audit.service';
import { CacheService } from '../../common/redis/cache.service';

export interface CommentNode {
  id: number;
  postId: number;
  parentId: number | null;
  content: string;
  authorName: string;
  avatar: any;
  createdAt: Date;
  replies?: CommentNode[];
}

@Injectable()
export class CommentService {
  private logger = new Logger('CommentService');
  /** AI 审核硬超时（毫秒）：外层兜底，防止模型卡死导致评论永久停在审核中 */
  private readonly moderateTimeoutMs = 20000;
  constructor(
    @InjectRepository(Comment) private comments: Repository<Comment>,
    @InjectRepository(Notification) private notifications: Repository<Notification>,
    @InjectRepository(Setting) private settings: Repository<Setting>,
    @InjectRepository(SensitiveWord) private sensitive: Repository<SensitiveWord>,
    private ai: AiService,
    private aiAudit: AiAuditService,
    private cache: CacheService,
  ) {}

  private async invalidateComments(postId: number) {
    await Promise.all([
      this.cache.delByPrefix(`comment:list:${postId}:`),
      this.cache.delByPrefix('comment:recent:'),
    ]);
  }
  private async invalidateAllComments() {
    await Promise.all([
      this.cache.delByPrefix('comment:list:'),
      this.cache.delByPrefix('comment:recent:'),
    ]);
  }

  private async getSetting(key: string, fallback: any) {
    const s = await this.settings.findOne({ where: { key } });
    return s ? s.value : fallback;
  }

  private filterSensitive(content: string, words: string[]): string {
    let result = content;
    for (const w of words) if (w) result = result.split(w).join('***');
    return result;
  }

  private buildTree(list: CommentNode[]): CommentNode[] {
    const map = new Map<number, CommentNode>();
    const roots: CommentNode[] = [];
    for (const c of list) {
      map.set(c.id, { ...c, replies: [] });
    }
    for (const c of list) {
      const node = map.get(c.id)!;
      if (c.parentId && map.has(c.parentId)) {
        map.get(c.parentId)!.replies!.push(node);
      } else {
        roots.push(node);
      }
    }
    return roots;
  }

  /** 全站最新已审核评论（公开，供首页侧栏展示），内容截断防泄露 */
  async recent(limit = 5) {
    const l = Math.min(Math.max(limit, 1), 20);
    return this.cache.getOrSet(`comment:recent:${l}`, this.cache.ttl.short, async () => {
      const rows = await this.comments.createQueryBuilder('c')
        .leftJoinAndSelect('c.post', 'p')
        .leftJoinAndSelect('c.user', 'u')
        .where('c.status = :status', { status: 'approved' })
        .andWhere('c.deletedAt IS NULL')
        .orderBy('c.createdAt', 'DESC')
        .take(l)
        .getMany();
      return rows.map((c) => ({
        id: c.id,
        postId: c.postId,
        postTitle: c.post?.title || '',
        postSlug: c.post?.slug || '',
        authorName: c.user?.nickname || c.authorName || '匿名访客',
        avatar: c.user?.avatar || null,
        content: (c.content || '').slice(0, 80),
        createdAt: c.createdAt,
      }));
    });
  }

  async list(postId: number, page = 1, pageSize = 20, flat = false) {
    const key = `comment:list:${postId}:${CacheService.hash({ page, pageSize, flat })}`;
    return this.cache.getOrSet(key, this.cache.ttl.short, async () => {
      const [list, total] = await this.comments.findAndCount({
        where: { postId, status: 'approved' },
        relations: ['user'],
        order: { createdAt: 'ASC' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      });
      const mapped: CommentNode[] = list.map((c) => ({
        id: c.id, postId: c.postId, parentId: c.parentId, content: c.content,
        authorName: c.user?.nickname || c.authorName,
        avatar: c.user?.avatar || null,
        createdAt: c.createdAt,
      }));
      const data = flat ? mapped : this.buildTree(mapped);
      return paginate(data, total, page, pageSize);
    });
  }

  async create(dto: any, user: User | undefined, ip: string, agent: string) {
    const requireLogin = await this.getSetting('comment.requireLogin', true);
    if (requireLogin && !user) throw new ForbiddenException('请先登录后再评论');
    const autoApprove = await this.getSetting('comment.autoApprove', false);
    const filterOn = await this.getSetting('comment.sensitiveFilter', true);
    const aiModerate = await this.getSetting('comment.aiModerate', false);
    let content = String(dto.content || '').trim();
    if (!content) throw new ForbiddenException('评论内容不能为空');
    content = sanitizeHtmlContent(content);
    if (filterOn) {
      const words = await this.sensitive.find({ take: 500 });
      content = this.filterSensitive(content, words.map((w) => w.word));
    }
    let status: 'approved' | 'pending';
    let aiStatus: Comment['aiStatus'] = 'skipped';
    if (aiModerate) {
      // 方案 A：先公开放行，AI 异步审核；不通过/无法判定时再撤回为待审
      status = 'approved';
      aiStatus = 'pending';
    } else {
      status = autoApprove ? 'approved' : 'pending';
    }
    const comment = this.comments.create({
      postId: dto.postId,
      parentId: dto.parentId || null,
      content,
      status,
      aiStatus,
      userId: user?.id || null,
      authorName: user?.nickname || dto.authorName || '匿名访客',
      authorEmail: user?.email || dto.authorEmail || '',
      ip, agent,
    });
    const saved = await this.comments.save(comment);
    await this.invalidateComments(Number(comment.postId));
    const mentionedUserIds: number[] = dto.mentionedUserIds?.length ? dto.mentionedUserIds : [];
    if (aiModerate) {
      // 异步审核不阻塞响应；@ 通知延迟到 AI 通过后再发，避免给被拒评论发通知
      void this.moderateAsync(saved, mentionedUserIds, user);
    } else {
      await this.sendMentionNotifications(saved, content, mentionedUserIds, user);
    }
    return status === 'approved'
      ? { id: saved.id, status: 'approved', aiStatus, message: '评论已发布' }
      : { id: saved.id, status: 'pending', aiStatus, message: '评论已提交，等待审核' };
  }

  async reply(parentId: number, dto: any, user: User | undefined, ip: string, agent: string) {
    const parent = await this.comments.findOne({ where: { id: parentId } });
    if (!parent) throw new NotFoundException('父评论不存在');
    return this.create({ ...dto, postId: parent.postId, parentId }, user, ip, agent);
  }

  async review(id: number, status: 'approved' | 'rejected') {
    const c = await this.comments.findOne({ where: { id } });
    if (!c) throw new NotFoundException('评论不存在');
    c.status = status;
    await this.comments.save(c);
    await this.invalidateComments(c.postId);
    if (status === 'approved' && c.userId) {
      await this.notifications.save(this.notifications.create({
        userId: c.userId, type: 'comment_approved', title: '你的评论已通过审核',
        content: c.content.slice(0, 100), payload: { commentId: c.id },
      }));
    }
    return { success: true, status };
  }

  async batchReview(ids: number[], status: 'approved' | 'rejected') {
    await this.comments.update(ids, { status });
    await this.invalidateAllComments();
    return { success: true, count: ids.length };
  }

  async remove(id: number, user: User) {
    const c = await this.comments.findOne({ where: { id } });
    if (!c) throw new NotFoundException('评论不存在');
    if (!user.isAdmin && c.userId !== user.id) throw new ForbiddenException('只能删除自己的评论');
    await this.comments.softRemove(c);
    await this.invalidateComments(c.postId);
    return { success: true };
  }

  async adminList(page = 1, pageSize = 20, status?: string) {
    const [list, total] = await this.comments.findAndCount({
      where: status ? { status: status as any } : {},
      relations: ['user'], order: { createdAt: 'DESC' },
      skip: (page - 1) * pageSize, take: pageSize,
    });
    return paginate(list, total, page, pageSize);
  }

  private async sendMentionNotifications(comment: Comment, content: string, mentionedUserIds: number[], user: User | undefined) {
    if (!mentionedUserIds?.length || !user) return;
    for (const uid of mentionedUserIds) {
      await this.notifications.save(this.notifications.create({
        userId: uid, type: 'comment_mention', title: '评论中提到了你',
        content: content.slice(0, 100), payload: { commentId: comment.id },
      }));
    }
  }

  /** 异步 AI 审核：通过则标记 approved 并补发通知；不通过/失败则撤回为 pending 转人工。全程不抛错。 */
  private async moderateAsync(comment: Comment, mentionedUserIds: number[], user: User | undefined) {
    try {
      let result: ModerateResult | null = null;
      try {
        result = await Promise.race([
          this.ai.moderateComment(comment.content),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('AI 审核超时')), this.moderateTimeoutMs),
          ),
        ]);
      } catch (e: any) {
        this.logger.warn(`AI 审核失败/超时，评论 ${comment.id} 转人工: ${e?.message}`);
        await this.comments.update(comment.id, { status: 'pending', aiStatus: 'failed' });
        await this.invalidateComments(comment.postId);
        await this.aiAudit.record({
          targetType: 'comment', targetId: comment.id,
          authorName: comment.authorName || '', content: comment.content,
          aiStatus: 'failed', reason: e?.message || 'AI 审核异常',
        });
        return;
      }
      if (result && result.approved === true) {
        await this.comments.update(comment.id, { aiStatus: 'approved' });
        this.logger.log(`AI 审核通过评论 ${comment.id}`);
        await this.sendMentionNotifications(comment, comment.content, mentionedUserIds, user);
      } else {
        const reason = result?.reason || '无法判定';
        await this.comments.update(comment.id, { status: 'pending', aiStatus: 'rejected' });
        await this.invalidateComments(comment.postId);
        this.logger.log(`AI 审核撤回评论 ${comment.id}: ${reason}`);
        await this.aiAudit.record({
          targetType: 'comment', targetId: comment.id,
          authorName: comment.authorName || '', content: comment.content,
          aiStatus: 'rejected', reason,
        });
      }
    } catch (e) {
      this.logger.error(`AI 审核异步任务异常 评论 ${comment.id}`, e);
    }
  }

  /** 兜底：进程崩溃导致审核任务丢失时，把卡在 pending 超过 60s 的评论转人工 */
  @Cron(CronExpression.EVERY_MINUTE)
  async recoverStaleModerations() {
    try {
      const stale = await this.comments.createQueryBuilder('c')
        .where('c.aiStatus = :s', { s: 'pending' })
        .andWhere('c.createdAt < :t', { t: new Date(Date.now() - 60_000) })
        .getMany();
      if (!stale.length) return;
      const ids = stale.map((c) => c.id);
      await this.comments.update(ids, { status: 'pending', aiStatus: 'failed' });
      for (const c of stale) {
        await this.aiAudit.record({
          targetType: 'comment', targetId: c.id,
          authorName: c.authorName || '', content: c.content,
          aiStatus: 'failed', reason: '审核任务异常丢失，已转人工复核',
        });
      }
      this.logger.warn(`兜底：${ids.length} 条评论审核超时未完成，已转人工: ${ids.join(',')}`);
    } catch (e) {
      this.logger.error('审核兜底任务失败', e);
    }
  }
}