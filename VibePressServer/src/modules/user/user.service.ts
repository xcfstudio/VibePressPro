import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { User } from '../../entities/user.entity';
import { Role } from '../../entities/role.entity';
import { Permission } from '../../entities/permission.entity';
import { RefreshToken } from '../../entities/refresh-token.entity';
import { RegisterDto } from '../auth/dto/auth.dto';
import { paginate } from '../../common/pagination.dto';

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User) private users: Repository<User>,
    @InjectRepository(Role) private roles: Repository<Role>,
    @InjectRepository(Permission) private permissions: Repository<Permission>,
    @InjectRepository(RefreshToken) private tokens: Repository<RefreshToken>,
  ) {}

  async register(dto: RegisterDto, allowRegister: boolean) {
    if (!allowRegister) throw new BadRequestException('站点已关闭注册');
    const exists = await this.users.findOne({ where: { username: dto.username } });
    if (exists) throw new BadRequestException('用户名已存在');
    const visitor = await this.roles.findOne({ where: { code: 'visitor' } });
    const user = this.users.create({
      username: dto.username,
      email: dto.email || null,
      nickname: dto.nickname || dto.username,
      passwordHash: await bcrypt.hash(dto.password, 10),
      roles: visitor ? [visitor] : [],
    });
    await this.users.save(user);
    return { id: user.id, username: user.username };
  }

  async list(page = 1, pageSize = 20) {
    const [list, total] = await this.users.findAndCount({
      relations: ['roles'], order: { createdAt: 'DESC' },
      skip: (page - 1) * pageSize, take: pageSize,
    });
    return paginate(list.map((u) => ({
      id: u.id, username: u.username, email: u.email, nickname: u.nickname,
      status: u.status, roles: u.roles.map((r) => r.code), createdAt: u.createdAt,
    })), total, page, pageSize);
  }

  async findOne(id: number) {
    const u = await this.users.findOne({ where: { id }, relations: ['roles'] });
    if (!u) throw new NotFoundException('用户不存在');
    return {
      id: u.id, username: u.username, nickname: u.nickname, bio: u.bio,
      avatar: u.avatar, roles: u.roles.map((r) => r.code), status: u.status,
    };
  }

  async updateSelf(id: number, dto: Partial<User>) {
    const u = await this.users.findOne({ where: { id } });
    if (!u) throw new NotFoundException('用户不存在');
    if (dto.nickname !== undefined) u.nickname = dto.nickname;
    if (dto.bio !== undefined) u.bio = dto.bio;
    if (dto.avatarAssetId !== undefined) u.avatarAssetId = dto.avatarAssetId;
    await this.users.save(u);
    return this.findOne(id);
  }

  async adminUpdate(id: number, dto: { roleCodes?: string[]; status?: string; nickname?: string }) {
    const u = await this.users.findOne({ where: { id } });
    if (!u) throw new NotFoundException('用户不存在');
    if (Array.isArray(dto.roleCodes)) {
      u.roles = dto.roleCodes.length
        ? await this.roles.find({ where: { code: In(dto.roleCodes) } })
        : [];
    }
    if (dto.status) u.status = dto.status as any;
    if (dto.nickname) u.nickname = dto.nickname;
    await this.users.save(u);
    return this.findOne(id);
  }

  async resetPassword(id: number, newPassword: string) {
    const u = await this.users.findOne({ where: { id } });
    if (!u) throw new NotFoundException('用户不存在');
    if (!newPassword || newPassword.length < 6) throw new BadRequestException('新密码长度不能少于 6 位');
    u.passwordHash = await bcrypt.hash(newPassword, 10);
    await this.users.save(u);
    await this.tokens.createQueryBuilder()
      .update(RefreshToken).set({ revokedAt: new Date() })
      .where('userId = :userId AND revokedAt IS NULL', { userId: id }).execute();
    return { success: true };
  }

  async remove(id: number) {
    await this.users.softDelete(id);
    return { success: true };
  }

  async listRoles() { return this.roles.find({ relations: ['permissions'] }); }
  async listPermissions() { return this.permissions.find(); }

  async createRole(dto: { code: string; name: string; description?: string; permissions?: string[] }) {
    const perms = dto.permissions?.length
      ? await this.permissions.find({ where: { code: In(dto.permissions) } })
      : [];
    const role = this.roles.create({ code: dto.code, name: dto.name, description: dto.description || '', permissions: perms });
    return this.roles.save(role);
  }

  async updateRole(id: number, dto: { name?: string; description?: string; permissions?: string[] }) {
    const role = await this.roles.findOne({ where: { id } });
    if (!role) throw new NotFoundException('角色不存在');
    if (dto.name) role.name = dto.name;
    if (dto.description !== undefined) role.description = dto.description;
    if (Array.isArray(dto.permissions)) {
      role.permissions = dto.permissions.length
        ? await this.permissions.find({ where: { code: In(dto.permissions) } })
        : [];
    }
    return this.roles.save(role);
  }

  async removeRole(id: number) {
    await this.roles.delete(id);
    return { success: true };
  }
}