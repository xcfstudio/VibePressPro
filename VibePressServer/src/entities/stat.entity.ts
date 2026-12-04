import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Index } from 'typeorm';

@Entity('stat_visit_log')
@Index('idx_visit_log_dedup', ['postId', 'ip', 'ua', 'visitedAt'])
@Index('idx_visit_log_page_dedup', ['path', 'ip', 'ua', 'visitedAt'])
@Index('idx_visit_log_visited_at', ['visitedAt'])
export class StatVisitLog {
  @PrimaryGeneratedColumn() id: number;
  @Column({ length: 512 }) path: string;
  @Column({ length: 64, default: '' }) ip: string;
  @Column({ length: 512, default: '' }) ua: string;
  @Column({ type: "int", nullable: true }) userId: number | null;
  @Column({ type: "int", nullable: true }) postId: number | null;
  @Column({ type: 'timestamptz', default: () => 'now()' }) visitedAt: Date;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}

@Entity('stat_post_daily')
export class StatPostDaily {
  @PrimaryGeneratedColumn() id: number;
  @Column() postId: number;
  @Column({ type: 'date' }) date: string;
  @Column({ default: 0 }) pv: number;
  @Column({ default: 0 }) uv: number;
}

@Entity('stat_site_daily')
export class StatSiteDaily {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'date', unique: true }) date: string;
  @Column({ default: 0 }) pv: number;
  @Column({ default: 0 }) uv: number;
}