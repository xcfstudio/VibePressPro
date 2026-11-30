import { Entity, PrimaryGeneratedColumn, Column, ManyToMany, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { Post } from './post.entity';

@Entity('tag')
export class Tag {
  @PrimaryGeneratedColumn() id: number;
  @Column({ length: 64, unique: true }) name: string;
  @Column({ unique: true, length: 80 }) slug: string;
  @Column({ length: 16, default: '#409eff' }) color: string;
  @Column({ default: 0 }) postCount: number;
  @ManyToMany(() => Post, (p) => p.tags) posts: Post[];
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
}