import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, DeleteDateColumn, ManyToOne, JoinColumn } from 'typeorm';

@Entity('link_group')
export class LinkGroup {
  @PrimaryGeneratedColumn() id: number;
  @Column({ length: 64 }) name: string;
  @Column({ default: 0 }) sort: number;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
}

@Entity('link')
export class Link {
  @PrimaryGeneratedColumn() id: number;
  @Column({ length: 64 }) name: string;
  @Column({ length: 512 }) url: string;
  @Column({ length: 512, default: '' }) logo: string;
  @Column({ length: 255, default: '' }) description: string;
  @Column({ default: 0 }) sort: number;
  @Column({ default: true }) isActive: boolean;
  @Column({ type: 'int', nullable: true }) groupId: number | null;
  @ManyToOne(() => LinkGroup, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'groupId' })
  group: LinkGroup | null;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
  @DeleteDateColumn({ type: 'timestamptz', nullable: true }) deletedAt: Date | null;
}

@Entity('page')
export class Page {
  @PrimaryGeneratedColumn() id: number;
  @Column({ length: 200 }) title: string;
  @Column({ unique: true, length: 220 }) slug: string;
  @Column({ type: 'text', default: '' }) contentMd: string;
  @Column({ type: 'text', default: '' }) contentHtml: string;
  @Column({ length: 200, default: '' }) seoTitle: string;
  @Column({ length: 500, default: '' }) seoDescription: string;
  @Column({ default: true }) isPublished: boolean;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
  @DeleteDateColumn({ type: 'timestamptz', nullable: true }) deletedAt: Date | null;
}

@Entity('audit_log')
export class AuditLog {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: "int", nullable: true }) operatorId: number | null;
  @Column({ length: 64 }) operatorName: string;
  @Column({ length: 128 }) action: string;
  @Column({ length: 128, default: '' }) target: string;
  @Column({ type: 'jsonb', default: {} }) detail: any;
  @Column({ length: 64, default: '' }) ip: string;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}

@Entity('banner')
export class Banner {
  @PrimaryGeneratedColumn() id: number;
  @Column({ length: 200, default: '' }) title: string;
  @Column({ length: 500, default: '' }) description: string;
  @Column({ length: 512 }) imageUrl: string;
  @Column({ length: 512, default: '' }) linkUrl: string;
  @Column({ default: 0 }) sort: number;
  @Column({ default: true }) isActive: boolean;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
}

@Entity('message')
export class Message {
  @PrimaryGeneratedColumn() id: number;
  @Column({ length: 64, default: '匿名用户' }) authorName: string;
  @Column({ length: 128, default: '' }) authorEmail: string;
  @Column({ type: 'text' }) content: string;
  @Column({ type: 'varchar', length: 32, default: 'pending' }) status: 'pending' | 'approved' | 'rejected';
  @Column({ type: 'varchar', length: 32, default: 'skipped' }) aiStatus: 'skipped' | 'pending' | 'approved' | 'rejected' | 'failed';
  @Column({ length: 64, default: '' }) ip: string;
  @Column({ length: 512, default: '' }) agent: string;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
  @DeleteDateColumn({ type: 'timestamptz', nullable: true }) deletedAt: Date | null;
}