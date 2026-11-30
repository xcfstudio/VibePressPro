import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, DeleteDateColumn,
  ManyToOne, ManyToMany, JoinTable, JoinColumn, Index,
} from 'typeorm';
import { User } from './user.entity';
import { Category } from './category.entity';
import { Tag } from './tag.entity';
import { Asset } from './asset.entity';

@Entity('post')
export class Post {
  @PrimaryGeneratedColumn() id: number;
  @Column({ length: 200 }) title: string;
  @Index({ unique: true })
  @Column({ length: 220 }) slug: string;
  @Column({ length: 500, default: '' }) summary: string;
  @Column({ type: 'text', default: '' }) contentMd: string;
  @Column({ type: 'text', default: '' }) contentHtml: string;

  @Column({ type: "int", nullable: true }) coverAssetId: number | null;
  @ManyToOne(() => Asset, { nullable: true, eager: true })
  @JoinColumn({ name: 'coverAssetId' })
  cover: Asset | null;

  @Column() authorId: number;
  @ManyToOne(() => User, (u) => u.posts)
  @JoinColumn({ name: 'authorId' })
  author: User;

  @Column({ type: "int", nullable: true }) categoryId: number | null;
  @ManyToOne(() => Category, (c) => c.posts, { nullable: true, eager: true })
  @JoinColumn({ name: 'categoryId' })
  category: Category | null;

  @ManyToMany(() => Tag, (t) => t.posts, { eager: true })
  @JoinTable({
    name: 'post_tag',
    joinColumn: { name: 'postId', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'tagId', referencedColumnName: 'id' },
  })
  tags: Tag[];

  @Column({ type: 'varchar', length: 32, default: 'draft' }) status: 'draft' | 'published' | 'scheduled' | 'archived';
  @Column({ type: 'varchar', length: 32, default: 'public' }) visibility: 'public' | 'private' | 'password';
  @Column({ type: "varchar", select: false, nullable: true, length: 200 }) passwordHash: string | null;
  @Column({ type: 'timestamptz', nullable: true }) publishedAt: Date | null;
  @Column({ default: false }) isTop: boolean;
  @Column({ default: true }) allowComment: boolean;
  @Column({ default: 0 }) views: number;
  @Column({ default: 0 }) likes: number;
  @Column({ default: 0 }) wordCount: number;
  @Column({ default: 1 }) readingMinutes: number;
  @Column({ length: 200, default: '' }) seoTitle: string;
  @Column({ length: 500, default: '' }) seoDescription: string;
  @Column({ type: 'jsonb', default: {} }) metaJson: Record<string, any>;

  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
  @DeleteDateColumn({ type: 'timestamptz', nullable: true }) deletedAt: Date | null;
}