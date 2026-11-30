import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, CreateDateColumn, UpdateDateColumn, DeleteDateColumn } from 'typeorm';
import { Post } from './post.entity';

@Entity('category')
export class Category {
  @PrimaryGeneratedColumn() id: number;
  @Column({ length: 64 }) name: string;
  @Column({ unique: true, length: 80 }) slug: string;
  @Column({ type: "int", nullable: true }) parentId: number | null;
  @ManyToOne(() => Category, { nullable: true }) parent: Category | null;
  @Column({ default: 0 }) sort: number;
  @Column({ length: 500, default: '' }) description: string;
  @Column({ type: "int", nullable: true }) coverAssetId: number | null;
  @Column({ default: 0 }) postCount: number;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
  @DeleteDateColumn({ type: 'timestamptz', nullable: true }) deletedAt: Date | null;
  posts: Post[];
}