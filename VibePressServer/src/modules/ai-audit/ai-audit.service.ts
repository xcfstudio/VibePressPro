import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { AiAuditLog } from '../../entities/ai-audit-log.entity';
import { paginate } from '../../common/pagination.dto';

export type AuditTargetType = 'comment' | 'message';

@Injectable()
export class AiAuditService {
  constructor(
    @InjectRepository(AiAuditLog) private logs: Repository<AiAuditLog>,
  ) {}

  /** 记录一条 AI 审核结果（仅非通过：rejected/failed）。 */
  async record(dto: {
    targetType: AuditTargetType;
    targetId: number;
    authorName: string;
    content: string;
    aiStatus: 'rejected' | 'failed';
    reason: string;
  }) {
    try {
      await this.logs.save(this.logs.create({
        targetType: dto.targetType,
        targetId: dto.targetId,
        authorName: dto.authorName || '',
        content: dto.content || '',
        aiStatus: dto.aiStatus,
        reason: dto.reason || '',
      }));
    } catch {
      /* 日志写入失败不应影响主流程 */
    }
  }

  /** 分页查询某类内容的 AI 审核日志（默认仅看不合规，可按状态筛选）。 */
  async list(targetType: AuditTargetType, page = 1, pageSize = 20, aiStatus?: string) {
    const where: any = { targetType };
    if (aiStatus) where.aiStatus = aiStatus;
    else where.aiStatus = In(['rejected', 'failed']);
    const [list, total] = await this.logs.findAndCount({
      where,
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return paginate(list, total, page, pageSize);
  }

  /** 清空某类内容的全部 AI 审核日志（物理删除）。 */
  async clear(targetType: AuditTargetType) {
    const result = await this.logs.delete({ targetType });
    return { success: true, deleted: result.affected || 0 };
  }
}