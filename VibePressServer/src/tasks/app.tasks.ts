import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import { PostService } from '../modules/post/post.service';
import { StatisticService } from '../modules/statistic/statistic.service';
import { AuditLog } from '../entities/misc.entity';

@Injectable()
export class AppTasks {
  private readonly logger = new Logger('Tasks');
  constructor(
    private posts: PostService,
    private stats: StatisticService,
    private config: ConfigService,
    @InjectRepository(AuditLog) private audits: Repository<AuditLog>,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async publishDue() {
    try {
      const n = await this.posts.publishDue();
      if (n > 0) this.logger.log(`定时发布：已发布 ${n} 篇文章`);
    } catch (e) { this.logger.error('定时发布失败', e); }
  }

  @Cron('*/5 * * * *')
  async aggregateStats() {
    try {
      await this.stats.aggregate();
      await this.posts.recountCategoryTags();
    } catch (e) { this.logger.error('统计聚合失败', e); }
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async cleanupAuditLogs() {
    try {
      const days = Number(this.config.get<string>('AUDIT_LOG_RETENTION_DAYS', '90')) || 90;
      const cutoff = new Date(Date.now() - days * 86400_000);
      const res = await this.audits.delete({ createdAt: LessThan(cutoff) });
      if (res.affected) this.logger.log(`审计日志清理：删除 ${days} 天前记录 ${res.affected} 条`);
    } catch (e) { this.logger.error('审计日志清理失败', e); }
  }
}