import { Entity, PrimaryGeneratedColumn, Column, ManyToMany } from 'typeorm';
import { Role } from './role.entity';

@Entity('permission')
export class Permission {
  @PrimaryGeneratedColumn() id: number;
  @Column({ unique: true, length: 96 }) code: string;
  @Column({ length: 128 }) description: string;
  @ManyToMany(() => Role, (r) => r.permissions) roles: Role[];
}
