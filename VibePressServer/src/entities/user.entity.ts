import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, DeleteDateColumn,
  ManyToOne, ManyToMany, JoinTable, OneToMany, JoinColumn,
} from 'typeorm';
import { Role } from './role.entity';
import { RefreshToken } from './refresh-token.entity';
import { Post } from './post.entity';
import { Comment } from './comment.entity';
import { Notification } from './notification.entity';
import { Asset } from './asset.entity';

@Entity('user')
export class User {
  @PrimaryGeneratedColumn() id: number;
  @Column({ unique: true, length: 64 }) username: string;
  @Column({ type: "varchar", unique: true, length: 128, nullable: true }) email: string | null;
  @Column({ select: false, length: 200 }) passwordHash: string;
  @Column({ length: 64, default: '' }) nickname: string;
  @Column({ length: 500, default: '' }) bio: string;
  @Column({ type: "int", nullable: true }) avatarAssetId: number | null;
  @ManyToOne(() => Asset, { nullable: true, eager: false })
  @JoinColumn({ name: 'avatarAssetId' })
  avatar: Asset | null;
  @Column({ type: 'varchar', length: 32, default: 'active' }) status: 'active' | 'disabled';

  @ManyToMany(() => Role, (role) => role.users, { eager: true })
  @JoinTable({
    name: 'user_role',
    joinColumn: { name: 'userId', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'roleId', referencedColumnName: 'id' },
  })
  roles: Role[];

  @OneToMany(() => RefreshToken, (t) => t.user) refreshTokens: RefreshToken[];
  @OneToMany(() => Post, (p) => p.author) posts: Post[];
  @OneToMany(() => Comment, (c) => c.user) comments: Comment[];
  @OneToMany(() => Notification, (n) => n.user) notifications: Notification[];

  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
  @DeleteDateColumn({ type: 'timestamptz', nullable: true }) deletedAt: Date | null;

  get permissions(): string[] {
    const set = new Set<string>();
    for (const r of this.roles || []) {
      for (const p of r.permissions || []) set.add(p.code);
    }
    return [...set];
  }

  get isAdmin(): boolean {
    return this.permissions.includes('*') || (this.roles || []).some((r) => r.code === 'admin');
  }
}