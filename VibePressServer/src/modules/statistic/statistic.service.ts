import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Not, IsNull } from 'typeorm';
import { StatVisitLog, StatPostDaily } from '../../entities/stat.entity';
import { Post } from '../../entities/post.entity';
import { Comment } from '../../entities/comment.entity';
import { User } from '../../entities/user.entity';
import { Setting } from '../../entities/setting.entity';
import { Response } from 'express';

const DEDUP_WINDOW_MS = 10 * 60 * 1000;
const WATERMARK_KEY = 'stat.lastAggregatedAt';
const LOG_RETENTION_DAYS = 90;

@Injectable()
export class StatisticService {
  constructor(
    @InjectRepository(StatVisitLog) private logs: Repository<StatVisitLog>,
    @InjectRepository(StatPostDaily) private daily: Repository<StatPostDaily>,
    @InjectRepository(Post) private posts: Repository<Post>,
    @InjectRepository(Comment) private comments: Repository<Comment>,
    @InjectRepository(User) private users: Repository<User>,
    @InjectRepository(Setting) private settings: Repository<Setting>,
  ) {}

  async recordView(postId: number, ip: string, ua: string, userId: number | null) {
    const post = await this.posts.findOne({ where: { id: postId } });
    if (!post) throw new NotFoundException('文章不存在');
    if (post.status !== 'published' || post.visibility !== 'public') {
      throw new NotFoundException('文章不存在');
    }
    const dup = await this.logs.findOne({
      where: { postId, ip, ua },
      order: { visitedAt: 'DESC' },
    });
    if (dup?.visitedAt && Date.now() - dup.visitedAt.getTime() < DEDUP_WINDOW_MS) {
      return { success: true, deduped: true };
    }
    await this.logs.save(this.logs.create({ path: `/post/${postId}`, ip, ua, postId, userId }));
    return { success: true };
  }

  async postStat(postId: number) {
    const post = await this.posts.findOne({ where: { id: postId } });
    const todayRow = await this.daily.createQueryBuilder('d')
      .where('d."postId" = :postId', { postId })
      .andWhere('d.date = CURRENT_DATE')
      .getOne();
    const todayRaw = await this.logs.createQueryBuilder('l')
      .select('COUNT(*)', 'pv')
      .addSelect('COUNT(DISTINCT l.ip)', 'uv')
      .where('l."postId" = :postId', { postId })
      .andWhere('l."visitedAt" >= CURRENT_DATE')
      .getRawOne();
    const todayLogPv = Number(todayRaw?.pv ?? 0);
    const todayLogUv = Number(todayRaw?.uv ?? 0);
    const aggregatedTodayPv = todayRow?.pv ?? 0;
    const pv = (post?.views ?? 0) + Math.max(0, todayLogPv - aggregatedTodayPv);
    return { postId, pv, todayPv: todayLogPv, todayUv: todayLogUv };
  }

  async siteOverview() {
    const [postCount, commentCount, userCount, visitCount] = await Promise.all([
      this.posts.count(), this.comments.count(), this.users.count(), this.logs.count(),
    ]);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const todayVisits = await this.logs.createQueryBuilder('l')
      .where('l.visitedAt >= :today', { today }).getCount();
    return {
      totalPosts: postCount, totalComments: commentCount, totalUsers: userCount,
      totalVisits: visitCount, todayVisits,
    };
  }

  /** 公开版站点概览：只返回博客相关的非敏感数字，供首页 Hero 展示 */
  async siteOverviewPublic() {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const [postCount, commentCount, visitCount, todayVisits] = await Promise.all([
      this.posts.count({ where: { status: 'published', visibility: 'public' } }),
      this.comments.count({ where: { status: 'approved' } }),
      this.logs.count(),
      this.logs.createQueryBuilder('l').where('l.visitedAt >= :today', { today }).getCount(),
    ]);
    return {
      totalPosts: postCount, totalComments: commentCount,
      totalVisits: visitCount, todayVisits,
    };
  }

  async logList(page = 1, pageSize = 20) {
    const [list, total] = await this.logs.findAndCount({
      order: { visitedAt: 'DESC' }, skip: (page - 1) * pageSize, take: pageSize,
    });
    return { list, total, page, pageSize };
  }

  /**
   * 流式导出全部访问日志为 CSV：写入 UTF-8 BOM 保证 Excel/WPS 中文不乱码，
   * 用 (visitedAt, id) 游标分批查询避免一次性加载撑爆内存，并处理写流背压。
   */
  async exportLogsCsv(res: Response) {
    const escape = (v: any) => {
      const s = v == null ? '' : String(v);
      return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const fmt = (d: Date | null) => {
      if (!d) return '';
      const p = (n: number) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
    };
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.write('\uFEFF');
    res.write(['路径', 'IP', 'User-Agent', '用户ID', '文章ID', '访问时间'].join(',') + '\r\n');

    const BATCH = 500;
    let lastVisitedAt: Date | null = null;
    let lastId = 0;
    let hasMore = true;
    while (hasMore) {
      const qb = this.logs.createQueryBuilder('l')
        .orderBy('l.visitedAt', 'DESC')
        .addOrderBy('l.id', 'DESC')
        .take(BATCH);
      if (lastVisitedAt) {
        qb.where('(l.visitedAt < :va OR (l.visitedAt = :va AND l.id < :id))', { va: lastVisitedAt, id: lastId });
      }
      const rows = await qb.getMany();
      if (!rows.length) break;
      let chunk = '';
      for (const r of rows) {
        chunk += [escape(r.path), escape(r.ip), escape(r.ua), escape(r.userId), escape(r.postId), fmt(r.visitedAt)].join(',') + '\r\n';
      }
      if (!res.write(chunk)) {
        await new Promise<void>((resolve) => res.once('drain', resolve));
      }
      const last = rows[rows.length - 1];
      lastVisitedAt = last.visitedAt;
      lastId = last.id;
      if (rows.length < BATCH) hasMore = false;
    }
    res.end();
  }

  /** 清空全部访问日志（物理删除）。注意：TypeORM 不允许 delete({}) 空条件，故用 id IS NOT NULL 覆盖全部行。 */
  async clearLogs() {
    const result = await this.logs.delete({ id: Not(IsNull()) });
    return { success: true, deleted: result.affected || 0 };
  }

  /**
   * 增量聚合：从水位线所在自然日起聚合访问日志到 stat_post_daily，并回写 post.views。
   * - 无水位线（首次运行）：全量重建，保证历史数据不丢；
   * - 有水位线：从该时刻所在自然日的 0 点起聚合，整天覆盖、覆盖写幂等，
   *   停机超过任意时长后重启都能补回中间数据；
   * - 日期边界一律用数据库函数（date_trunc / to_char / CURRENT_DATE），与聚合口径保持一致。
   */
  async aggregate() {
    const wmRow = await this.settings.findOne({ where: { key: WATERMARK_KEY } });
    const watermark = wmRow?.value ? new Date(wmRow.value) : null;

    const qb = this.logs.createQueryBuilder('l')
      .select('l."postId"', 'postId')
      .addSelect("to_char(l.\"visitedAt\", 'YYYY-MM-DD')", 'date')
      .addSelect('COUNT(*)', 'pv')
      .addSelect('COUNT(DISTINCT l.ip)', 'uv')
      .where('l."postId" IS NOT NULL');
    if (watermark) {
      qb.andWhere('l."visitedAt" >= date_trunc(\'day\', :wm::timestamptz)', { wm: watermark.toISOString() });
    }
    qb.groupBy('l."postId"')
      .addGroupBy("to_char(l.\"visitedAt\", 'YYYY-MM-DD')");
    const rows = await qb.getRawMany();

    for (const r of rows) {
      const existing = await this.daily.findOne({ where: { postId: r.postId, date: r.date } });
      if (existing) {
        existing.pv = Number(r.pv); existing.uv = Number(r.uv);
        await this.daily.save(existing);
      } else {
        await this.daily.save(this.daily.create({ postId: r.postId, date: r.date, pv: Number(r.pv), uv: Number(r.uv) }));
      }
      const totalViews = await this.daily.createQueryBuilder('d')
        .select('COALESCE(SUM(d.pv), 0)', 'total')
        .where('d."postId" = :postId', { postId: r.postId })
        .getRawOne();
      await this.posts.update(r.postId, { views: Number(totalViews.total) });
    }

    const now = new Date();
    if (wmRow) {
      wmRow.value = now.toISOString();
      await this.settings.save(wmRow);
    } else {
      await this.settings.save(this.settings.create({ key: WATERMARK_KEY, value: now.toISOString(), group: 'stat', isPublic: false }));
    }

    const before = new Date();
    before.setDate(before.getDate() - LOG_RETENTION_DAYS);
    await this.logs.createQueryBuilder()
      .delete()
      .where('"visitedAt" < :before', { before })
      .execute();

    return { aggregated: rows.length };
  }
}