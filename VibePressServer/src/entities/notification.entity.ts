import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, CreateDateColumn } from 'typeorm';
import { User } from './user.entity';

@Entity('notification')
export class Notification {
  @PrimaryGeneratedColumn() id: number;
  @Column() userId: number;
  @ManyToOne(() => User, (u) => u.notifications, { onDelete: 'CASCADE' }) user: User;
  @Column({ length: 64 }) type: string;
  @Column({ length: 255 }) title: string;
  @Column({ length: 512, default: '' }) content: string;
  @Column({ type: 'jsonb', default: {} }) payload: any;
  @Column({ default: false }) isRead: boolean;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}

@Entity('subscriber')
export class Subscriber {
  @PrimaryGeneratedColumn() id: number;
  @Column({ unique: true, length: 128 }) email: string;
  @Column({ length: 64, unique: true }) token: string;
  @Column({ type: 'varchar', length: 32, default: 'active' }) status: 'active' | 'unsubscribed';
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}

@Entity('sensitive_word')
export class SensitiveWord {
  @PrimaryGeneratedColumn() id: number;
  @Column({ unique: true, length: 128 }) word: string;
  @Column({ default: 1 }) level: number;
}