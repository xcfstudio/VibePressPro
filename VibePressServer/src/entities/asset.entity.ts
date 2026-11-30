import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, DeleteDateColumn, Index } from 'typeorm';

@Entity('asset')
export class Asset {
  @PrimaryGeneratedColumn() id: number;
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 36, nullable: true }) uuid: string | null;
  @Column({ length: 255 }) originalName: string;
  @Column({ length: 255 }) storedName: string;
  @Column({ length: 128 }) mime: string;
  @Column() size: number;
  @Column({ type: "int", nullable: true }) width: number | null;
  @Column({ type: "int", nullable: true }) height: number | null;
  @Column({ length: 512 }) path: string;
  @Column({ length: 512 }) url: string;
  @Column({ type: 'jsonb', default: {} }) thumbnails: { sm?: boolean; md?: boolean; lg?: boolean };
  @Column({ type: "int", nullable: true }) uploadedBy: number | null;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @DeleteDateColumn({ type: 'timestamptz', nullable: true }) deletedAt: Date | null;
}