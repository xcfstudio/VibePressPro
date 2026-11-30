import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';

@Entity('setting')
export class Setting {
  @PrimaryGeneratedColumn() id: number;
  @Column({ unique: true, length: 128 }) key: string;
  @Column({ type: 'jsonb' }) value: any;
  @Column({ length: 64, default: 'general' }) group: string;
  @Column({ default: false }) isPublic: boolean;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
}