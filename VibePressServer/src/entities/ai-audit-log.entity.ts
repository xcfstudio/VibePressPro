import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** AI 内容审核日志（不可变）：记录被 AI 判定不合规/失败的评论与留言，供后台复核追溯。
 *  与 comment/message 实体解耦：原文被改判或删除后日志仍保留。 */
@Entity('ai_audit_log')
export class AiAuditLog {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'varchar', length: 16 }) targetType: 'comment' | 'message';
  @Column({ type: 'int' }) targetId: number;
  @Column({ length: 64, default: '' }) authorName: string;
  @Column({ type: 'text' }) content: string;
  @Column({ type: 'varchar', length: 32 }) aiStatus: 'rejected' | 'failed';
  @Column({ type: 'text', default: '' }) reason: string;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}