import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { Post } from './post.entity';

@Entity('featured')
export class Featured {
  @PrimaryGeneratedColumn() id: number;

  @Column({ type: 'int' }) postId: number;

  @ManyToOne(() => Post, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'postId' })
  post: Post;

  @Column({ default: 0 }) sort: number;

  @Column({ length: 50, default: '' }) label: string;

  @Column({ length: 200, default: '' }) note: string;

  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}