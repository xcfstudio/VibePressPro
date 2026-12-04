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
import { CacheService } from '../../common/redis/cache.service';

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User) private users: Repository<User>,
    @InjectRepository(Role) private roles: Repository<Role>,
    @InjectRepository(Permission) private permissions: Repository<Permission>,
    @InjectRepository(RefreshToken) private tokens: Repository<RefreshToken>,
    private cache: CacheService,
  ) {}

  /** 失效单个用户的鉴权缓存与公开资料缓存 */
  private async invalidateUser(id: number) {
    await Promise.all([
      this.cache.del(`user:${id}`),
      this.cache.del(`user:public:${id}`),
    ]);
  }
  /** 角色/权限变更会影响所有持有该角色的用户，清空全部用户缓存 */
  private async invalidateAllUsers() {
    await this.cache.delByPrefix('user:');
  }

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

  async list(page = 1, pageSize = 20, keyword?: string, sort?: string, order?: string) {
    const qb = this.users.createQueryBuilder('u')
      .leftJoinAndSelect('u.roles', 'role')
      .where('u.deletedAt IS NULL');
    if (keyword && keyword.trim()) {
      const kw = `%${keyword.trim()}%`;
      qb.andWhere('(u.username ILIKE :kw OR u.nickname ILIKE :kw OR u.email ILIKE :kw)', { kw });
    }
    const sortField = this.resolveSortField(sort);
    const direction: 'ASC' | 'DESC' = order && order.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    qb.orderBy(`u.${sortField}`, direction);
    qb.skip((page - 1) * pageSize).take(pageSize);
    const [list, total] = await qb.getManyAndCount();
    return paginate(list.map((u) => ({
      id: u.id, username: u.username, email: u.email, nickname: u.nickname,
      status: u.status, roles: u.roles.map((r) => r.code),
      createdAt: u.createdAt, updatedAt: u.updatedAt,
    })), total, page, pageSize);
  }

  private resolveSortField(sort?: string): string {
    const map: Record<string, string> = {
      id: 'id',
      username: 'username',
      nickname: 'nickname',
      email: 'email',
      created: 'createdAt',
      createdAt: 'createdAt',
      updated: 'updatedAt',
      updatedAt: 'updatedAt',
    };
    return map[sort || ''] || 'createdAt';
  }

  async findOne(id: number) {
    return this.cache.getOrSet(`user:public:${id}`, this.cache.ttl.medium, async () => {
      const u = await this.users.findOne({ where: { id }, relations: ['roles'] });
      if (!u) throw new NotFoundException('用户不存在');
      return {
        id: u.id, username: u.username, nickname: u.nickname, bio: u.bio,
        avatar: u.avatar, roles: u.roles.map((r) => r.code), status: u.status,
      };
    });
  }

  async updateSelf(id: number, dto: Partial<User>) {
    const u = await this.users.findOne({ where: { id } });
    if (!u) throw new NotFoundException('用户不存在');
    if (dto.nickname !== undefined) u.nickname = dto.nickname;
    if (dto.bio !== undefined) u.bio = dto.bio;
    if (dto.avatarAssetId !== undefined) u.avatarAssetId = dto.avatarAssetId;
    await this.users.save(u);
    await this.invalidateUser(id);
    return this.findOne(id);
  }

  private async applyEmail(u: User, email: string | null | undefined, excludeId?: number) {
    if (email === undefined) return;
    const trimmed = email === null ? null : String(email).trim();
    if (!trimmed) { u.email = null; return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) throw new BadRequestException('邮箱格式不正确');
    const dup = await this.users.findOne({ where: { email: trimmed } });
    if (dup && dup.id !== excludeId) throw new BadRequestException('该邮箱已被其他用户使用');
    u.email = trimmed;
  }

  async adminCreate(dto: { username: string; password: string; email?: string | null; nickname?: string; roleCodes?: string[]; status?: string }) {
    const username = String(dto.username || '').trim();
    if (!username) throw new BadRequestException('用户名不能为空');
    if (!dto.password || dto.password.length < 6) throw new BadRequestException('密码长度不能少于 6 位');
    const exists = await this.users.findOne({ where: { username } });
    if (exists) throw new BadRequestException('用户名已存在');
    const user = this.users.create({
      username,
      email: null,
      nickname: String(dto.nickname || '').trim() || username,
      passwordHash: await bcrypt.hash(dto.password, 10),
      status: dto.status === 'disabled' ? 'disabled' : 'active',
    });
    await this.applyEmail(user, dto.email);
    if (Array.isArray(dto.roleCodes) && dto.roleCodes.length) {
      user.roles = await this.roles.find({ where: { code: In(dto.roleCodes) } });
    } else {
      const visitor = await this.roles.findOne({ where: { code: 'visitor' } });
      if (visitor) user.roles = [visitor];
    }
    await this.users.save(user);
    return this.findOne(user.id);
  }

  async adminUpdate(id: number, dto: { roleCodes?: string[]; status?: string; nickname?: string; email?: string | null }) {
    const u = await this.users.findOne({ where: { id } });
    if (!u) throw new NotFoundException('用户不存在');
    await this.applyEmail(u, dto.email, id);
    if (Array.isArray(dto.roleCodes)) {
      u.roles = dto.roleCodes.length
        ? await this.roles.find({ where: { code: In(dto.roleCodes) } })
        : [];
    }
    if (dto.status) u.status = dto.status as any;
    if (dto.nickname) u.nickname = dto.nickname;
    await this.users.save(u);
    await this.invalidateUser(id);
    return this.findOne(id);
  }

  async resetPassword(id: number, newPassword: string) {
    const u = await this.users.findOne({ where: { id } });
    if (!u) throw new NotFoundException('用户不存在');
    if (!newPassword || newPassword.length < 6) throw new BadRequestException('新密码长度不能少于 6 位');
    u.passwordHash = await bcrypt.hash(newPassword, 10);
    await this.users.save(u);
    await this.invalidateUser(id);
    await this.tokens.createQueryBuilder()
      .update(RefreshToken).set({ revokedAt: new Date() })
      .where('userId = :userId AND revokedAt IS NULL', { userId: id }).execute();
    return { success: true };
  }

  async remove(id: number) {
    await this.users.softDelete(id);
    await this.invalidateUser(id);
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
    const saved = await this.roles.save(role);
    await this.invalidateAllUsers();
    return saved;
  }

  async removeRole(id: number) {
    await this.roles.delete(id);
    await this.invalidateAllUsers();
    return { success: true };
  }
}