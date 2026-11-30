import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, CreateDateColumn, UpdateDateColumn, DeleteDateColumn } from 'typeorm';
import { Post } from './post.entity';
import { User } from './user.entity';

@Entity('comment')
export class Comment {
  @PrimaryGeneratedColumn() id: number;
  @Column() postId: number;
  @ManyToOne(() => Post, { onDelete: 'CASCADE' }) post: Post;
  @Column({ type: "int", nullable: true }) userId: number | null;
  @ManyToOne(() => User, { nullable: true }) user: User | null;
  @Column({ length: 64, default: '' }) authorName: string;
  @Column({ length: 128, default: '' }) authorEmail: string;
  @Column({ type: "int", nullable: true }) parentId: number | null;
  @ManyToOne(() => Comment, { nullable: true }) parent: Comment | null;
  @Column({ type: 'text' }) content: string;
  @Column({ type: 'varchar', length: 32, default: 'pending' }) status: 'pending' | 'approved' | 'rejected';
  /** AI 审核进度：skipped=未开启；pending=审核中；approved=AI通过；rejected=AI打回(已撤回)；failed=AI失败/超时(转人工) */
  @Column({ type: 'varchar', length: 32, default: 'skipped' }) aiStatus: 'skipped' | 'pending' | 'approved' | 'rejected' | 'failed';
  @Column({ length: 64, default: '' }) ip: string;
  @Column({ length: 512, default: '' }) agent: string;
  @Column({ type: 'jsonb', default: {} }) mentionedUserIds: number[];
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
  @DeleteDateColumn({ type: 'timestamptz', nullable: true }) deletedAt: Date | null;
}