import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, CreateDateColumn } from 'typeorm';
import { User } from './user.entity';

@Entity('refresh_token')
export class RefreshToken {
  @PrimaryGeneratedColumn() id: number;
  @Column({ length: 64, unique: true }) tokenHash: string;
  @ManyToOne(() => User, (u) => u.refreshTokens, { onDelete: 'CASCADE' }) user: User;
  @Column() userId: number;
  @Column({ type: 'timestamptz' }) expiresAt: Date;
  @Column({ type: 'timestamptz', nullable: true }) revokedAt: Date | null;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}