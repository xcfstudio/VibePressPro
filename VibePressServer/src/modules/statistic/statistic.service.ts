import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Not, IsNull, SelectQueryBuilder } from 'typeorm';
import { StatVisitLog, StatPostDaily, StatSiteDaily } from '../../entities/stat.entity';
import { Post } from '../../entities/post.entity';
import { Comment } from '../../entities/comment.entity';
import { User } from '../../entities/user.entity';
import { Setting } from '../../entities/setting.entity';
import { Response } from 'express';
import { CacheService } from '../../common/redis/cache.service';

const DEDUP_WINDOW_MS = 10 * 60 * 1000;
const WATERMARK_KEY = 'stat.lastAggregatedAt';
const LOG_RETENTION_DAYS = 90;
const SITE_PUBLIC_CACHE_KEY = 'stat:site-public';

@Injectable()
export class StatisticService {
  constructor(
    @InjectRepository(StatVisitLog) private logs: Repository<StatVisitLog>,
    @InjectRepository(StatPostDaily) private daily: Repository<StatPostDaily>,
    @InjectRepository(StatSiteDaily) private siteDaily: Repository<StatSiteDaily>,
    @InjectRepository(Post) private posts: Repository<Post>,
    @InjectRepository(Comment) private comments: Repository<Comment>,
    @InjectRepository(User) private users: Repository<User>,
    @InjectRepository(Setting) private settings: Repository<Setting>,
    private cache: CacheService,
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

  /** 通用页面访问上报（首页/列表/归档等非文章页）。path 由前端传入，按 (path, ip, ua) 10 分钟去重。 */
  async recordPageView(path: string, ip: string, ua: string, userId: number | null) {
    let clean = (path || '/').trim();
    if (!clean.startsWith('/')) clean = '/' + clean;
    clean = clean.split(/[?#]/)[0].slice(0, 512) || '/';
    const dup = await this.logs.findOne({
      where: { path: clean, ip, ua },
      order: { visitedAt: 'DESC' },
    });
    if (dup?.visitedAt && Date.now() - dup.visitedAt.getTime() < DEDUP_WINDOW_MS) {
      return { success: true, deduped: true };
    }
    await this.logs.save(this.logs.create({ path: clean, ip, ua, postId: null, userId }));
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

  /**
   * 站点访问计数（累计 / 今日）：以持久化表 stat_site_daily 为准，不再依赖易失的原始日志表，
   * 因此管理端清空访问日志不会归零。今日再叠加水位线之后尚未聚合的原始日志，保证实时性且不重复计数
   * （口径与 postStat 一致）。首次部署尚未完成聚合时回退为原始日志计数，保持历史行为一致。
   */
  private async siteVisitCounters(): Promise<{ totalVisits: number; todayVisits: number }> {
    const hasDaily = (await this.siteDaily.count()) > 0;
    if (!hasDaily) {
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const [all, todayC] = await Promise.all([
        this.logs.count(),
        this.logs.createQueryBuilder('l').where('l."visitedAt" >= :today', { today }).getCount(),
      ]);
      return { totalVisits: all, todayVisits: todayC };
    }

    const wmRow = await this.settings.findOne({ where: { key: WATERMARK_KEY } });
    const watermark = wmRow?.value ? new Date(wmRow.value) : null;
    const epoch = new Date(0);
    const lb = watermark && watermark.getTime() > epoch.getTime() ? watermark : epoch;

    const [sumRow, todayRow, unaggAll, unaggToday] = await Promise.all([
      this.siteDaily.createQueryBuilder('d').select('COALESCE(SUM(d.pv), 0)', 'total').getRawOne(),
      this.siteDaily.createQueryBuilder('d').where('d.date = CURRENT_DATE').getOne(),
      this.logs.createQueryBuilder('l').where('l."visitedAt" >= :lb', { lb }).getCount(),
      this.logs.createQueryBuilder('l')
        .where('l."visitedAt" >= :lb', { lb })
        .andWhere('l."visitedAt" >= CURRENT_DATE')
        .getCount(),
    ]);

    return {
      totalVisits: Number(sumRow?.total ?? 0) + unaggAll,
      todayVisits: (todayRow?.pv ?? 0) + unaggToday,
    };
  }

  async siteOverview() {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const [postCount, commentCount, userCount, visits, publishedPosts, draftPosts, pendingComments, todayComments] = await Promise.all([
      this.posts.count(),
      this.comments.count(),
      this.users.count(),
      this.siteVisitCounters(),
      this.posts.count({ where: { status: 'published' } }),
      this.posts.count({ where: { status: 'draft' } }),
      this.comments.count({ where: { status: 'pending' } }),
      this.comments.createQueryBuilder('c').where('c."createdAt" >= :today', { today }).getCount(),
    ]);
    return {
      totalPosts: postCount, totalComments: commentCount, totalUsers: userCount,
      totalVisits: visits.totalVisits, todayVisits: visits.todayVisits,
      publishedPosts, draftPosts, pendingComments, todayComments,
      uptime: Math.floor(process.uptime()),
    };
  }

  /**
   * 近 N 天站点访问趋势（PV/UV）：以持久化日表 stat_site_daily 为主，今日再叠加水位线之后
   * 尚未聚合的原始日志，口径与 siteVisitCounters 保持一致，保证趋势图今日值与概览卡片对得上。
   */
  async siteTrend(days: number) {
    const n = Math.min(Math.max(Math.floor(Number(days)) || 7, 1), 90);
    const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - (n - 1));

    const [rows, wmRow] = await Promise.all([
      this.siteDaily.createQueryBuilder('d')
        .where('d.date >= :start', { start: StatisticService.toDateKey(start) })
        .orderBy('d.date', 'ASC')
        .getMany(),
      this.settings.findOne({ where: { key: WATERMARK_KEY } }),
    ]);

    const map = new Map<string, { pv: number; uv: number }>();
    for (const r of rows) map.set(String(r.date).slice(0, 10), { pv: r.pv, uv: r.uv });

    const watermark = wmRow?.value ? new Date(wmRow.value) : null;
    const epoch = new Date(0);
    const lb = watermark && watermark.getTime() > epoch.getTime() ? watermark : epoch;
    const todayKey = StatisticService.toDateKey(new Date());
    const todayRaw = await this.logs.createQueryBuilder('l')
      .select('COUNT(*)', 'pv')
      .addSelect('COUNT(DISTINCT l.ip)', 'uv')
      .where('l."visitedAt" >= :lb', { lb })
      .andWhere('l."visitedAt" >= CURRENT_DATE')
      .getRawOne();
    const cur = map.get(todayKey) || { pv: 0, uv: 0 };
    map.set(todayKey, { pv: cur.pv + Number(todayRaw?.pv ?? 0), uv: cur.uv + Number(todayRaw?.uv ?? 0) });

    const list: { date: string; pv: number; uv: number }[] = [];
    for (let i = 0; i < n; i++) {
      const d = new Date(start); d.setDate(d.getDate() + i);
      const key = StatisticService.toDateKey(d);
      const v = map.get(key) || { pv: 0, uv: 0 };
      list.push({ date: key, pv: v.pv, uv: v.uv });
    }
    return { days: n, list };
  }

  private static toDateKey(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  /** 公开版站点概览：只返回博客相关的非敏感数字，供首页 Hero 展示 */
  async siteOverviewPublic() {
    return this.cache.getOrSet(SITE_PUBLIC_CACHE_KEY, this.cache.ttl.runtime, async () => {
      const [postCount, commentCount, visits] = await Promise.all([
        this.posts.count({ where: { status: 'published', visibility: 'public' } }),
        this.comments.count({ where: { status: 'approved' } }),
        this.siteVisitCounters(),
      ]);
      return {
        totalPosts: postCount, totalComments: commentCount,
        totalVisits: visits.totalVisits, todayVisits: visits.todayVisits,
      };
    });
  }

  async logList(params: {
    path?: string; ip?: string; userId?: number | string; postId?: number | string;
    startDate?: string; endDate?: string; page?: number; pageSize?: number;
  } = {}) {
    const page = Number(params.page) || 1;
    const pageSize = Number(params.pageSize) || 20;
    const qb = this.logs.createQueryBuilder('l');
    this.applyLogFilters(qb, params);
    const [list, total] = await qb
      .orderBy('l.visitedAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return { list, total, page, pageSize };
  }

  /** 访问日志列表与导出共用的筛选条件，保证两处口径一致。 */
  private applyLogFilters(qb: SelectQueryBuilder<StatVisitLog>, f: Record<string, any>) {
    if (f.path) {
      // "/" 是首页的精确路径，若按 "%/%" 包含匹配会命中所有路径（均以 / 开头），故精确匹配；其余值保持包含搜索。
      if (f.path === '/') {
        qb.andWhere('l.path = :pathExact', { pathExact: '/' });
      } else {
        qb.andWhere('l.path ILIKE :path', { path: `%${f.path}%` });
      }
    }
    if (f.ip) qb.andWhere('l.ip ILIKE :ip', { ip: `%${f.ip}%` });
    if (f.userId) qb.andWhere('l."userId" = :userId', { userId: Number(f.userId) });
    if (f.postId !== undefined && f.postId !== null && f.postId !== '') {
      qb.andWhere('l."postId" = :postId', { postId: Number(f.postId) });
    }
    const start = this.parseDayStart(f.startDate);
    if (start) qb.andWhere('l."visitedAt" >= :start', { start });
    const end = this.parseDayEndExclusive(f.endDate);
    if (end) qb.andWhere('l."visitedAt" < :end', { end });
  }

  private parseDayStart(s?: string): Date | null {
    if (!s || typeof s !== 'string') return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0, 0, 0, 0);
  }

  private parseDayEndExclusive(s?: string): Date | null {
    const d = this.parseDayStart(s);
    if (!d) return null;
    return new Date(d.getTime() + 86400_000);
  }

  /**
   * 流式导出全部访问日志为 CSV：写入 UTF-8 BOM 保证 Excel/WPS 中文不乱码，
   * 用 (visitedAt, id) 游标分批查询避免一次性加载撑爆内存，并处理写流背压。
   */
  async exportLogsCsv(res: Response, filters: Record<string, any> = {}) {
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
      this.applyLogFilters(qb, filters);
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
    // 累计/今日已落库到 stat_site_daily，仅刷新公开缓存让首页立即反映落库值
    await this.cache.del(SITE_PUBLIC_CACHE_KEY);
    return { success: true, deleted: result.affected || 0 };
  }

  /** 站点日聚合增量写入：已存在的日期在原值上累加，避免清空日志后被覆盖回退。 */
  private async upsertSiteDailyDelta(rows: Array<{ date: string; pv: number; uv: number }>) {
    for (const r of rows) {
      await this.siteDaily.query(
        `INSERT INTO stat_site_daily ("date", pv, uv) VALUES ($1, $2, $3)
         ON CONFLICT ("date") DO UPDATE SET pv = stat_site_daily.pv + EXCLUDED.pv, uv = stat_site_daily.uv + EXCLUDED.uv`,
        [r.date, r.pv, r.uv],
      );
    }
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

    // 站点级日聚合：增量累加（非覆盖）到 stat_site_daily，清空日志后累计/今日不会归零。
    // 表为空（新部署或升级后首次运行）时全量回填现有日志；之后按水位线增量，不重复计数。
    const siteDailyEmpty = (await this.siteDaily.count()) === 0;
    const siteQb = this.logs.createQueryBuilder('l')
      .select("to_char(l.\"visitedAt\", 'YYYY-MM-DD')", 'date')
      .addSelect('COUNT(*)', 'pv')
      .addSelect('COUNT(DISTINCT l.ip)', 'uv');
    if (watermark && !siteDailyEmpty) {
      siteQb.where('l."visitedAt" >= :wm', { wm: watermark.toISOString() });
    }
    const siteRows = await siteQb.groupBy("to_char(l.\"visitedAt\", 'YYYY-MM-DD')").getRawMany();
    await this.upsertSiteDailyDelta(siteRows.map((r) => ({ date: r.date, pv: Number(r.pv), uv: Number(r.uv) })));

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