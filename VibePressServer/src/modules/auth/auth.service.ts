import { Injectable, UnauthorizedException, BadRequestException, ForbiddenException, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { User } from '../../entities/user.entity';
import { RefreshToken } from '../../entities/refresh-token.entity';
import { AppConfig } from '../../config/app.config';
import { SettingService } from '../setting/setting.service';
import { verifyTotp, generateSecret } from '../../common/totp';

interface CaptchaRecord {
  code: string;
  expiresAt: number;
  attempts: number;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger('AuthService');
  private readonly captchaStore = new Map<string, CaptchaRecord>();
  constructor(
    @InjectRepository(User) private users: Repository<User>,
    @InjectRepository(RefreshToken) private tokens: Repository<RefreshToken>,
    private jwt: JwtService,
    private config: AppConfig,
    private settings: SettingService,
  ) {}

  private parseTtlMs(ttl: string): number {
    const match = ttl.match(/^(\d+)([smhd])$/);
    if (!match) return 7 * 24 * 3600 * 1000;
    const n = Number(match[1]);
    const unit = match[2];
    const mult: Record<string, number> = { s: 1000, m: 60 * 1000, h: 3600 * 1000, d: 24 * 3600 * 1000 };
    return n * (mult[unit] || 1000);
  }

  async issueTokensByCredentials(account: string, password: string) {
    const user = await this.validateUser(account, password);
    return this.issueTokens(user);
  }

  async issueTokensByTotp(code: string) {
    const enabled = await this.settings.get('security.totpEnabled', false);
    if (!enabled) throw new UnauthorizedException('TOTP 登录通道未开启');
    const secret = await this.settings.get('security.totpSecret', '');
    if (!secret) throw new UnauthorizedException('TOTP 密钥未配置');
    if (!/^\d{6}$/.test(code)) throw new BadRequestException('动态码为 6 位数字');
    const window = this.config.totp.timeToleranceMinutes;
    const ok = verifyTotp(code, secret, { digits: 6, step: 60, window });
    if (!ok) throw new UnauthorizedException('动态码错误或已过期');

    const boundUserId = await this.settings.get('security.totpUserId', null);
    const user = await this.users
      .createQueryBuilder('u')
      .leftJoinAndSelect('u.roles', 'r')
      .leftJoinAndSelect('r.permissions', 'p')
      .where('u.deletedAt IS NULL')
      .andWhere(boundUserId ? 'u.id = :uid' : 'r.code = :roleCode', boundUserId ? { uid: boundUserId } : { roleCode: 'admin' })
      .orderBy('u.id', 'ASC')
      .getOne();
    if (!user || user.status !== 'active') throw new UnauthorizedException('绑定的超管账号不存在或已禁用');
    if (!(user.roles || []).some((r) => r.code === 'admin')) {
      throw new UnauthorizedException('绑定账号非超管，禁止使用 TOTP 登录');
    }
    this.logger.log(`[TOTP 登录] 用户 ${user.username} 验证通过（容差 ±${window} 分钟）`);
    return this.issueTokens(user);
  }

  async totpStatus() {
    const enabled = await this.settings.get('security.totpEnabled', false);
    return { enabled: !!enabled };
  }

  generateTotpSecret() {
    const secret = generateSecret(20);
    return { secret };
  }

  async sendCaptcha(email: string) {
    if (!this.config.mailEnabled) {
      return { sent: false, message: '邮件服务未配置（SMTP_USER 为空），验证码发送跳过' };
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    this.captchaStore.set(email, { code, expiresAt: Date.now() + 5 * 60 * 1000, attempts: 0 });
    this.logger.log(`[验证码] ${email} -> ${code}（5 分钟有效，生产应通过 SMTP 发送）`);
    return { sent: true, expiresIn: 300 };
  }

  private verifyCaptcha(email: string, code: string): boolean {
    const record = this.captchaStore.get(email);
    if (!record) return false;
    if (Date.now() > record.expiresAt) {
      this.captchaStore.delete(email);
      return false;
    }
    if (record.attempts >= 5) {
      this.captchaStore.delete(email);
      return false;
    }
    record.attempts += 1;
    if (record.code !== code) return false;
    this.captchaStore.delete(email);
    return true;
  }

  async resetPassword(email: string, code: string, newPassword: string) {
    const user = await this.users.findOne({ where: { email } });
    if (!user) throw new BadRequestException('邮箱不存在');
    if (!this.config.mailEnabled) throw new BadRequestException('邮件服务未配置，无法重置密码');
    if (!this.verifyCaptcha(email, code)) throw new BadRequestException('验证码错误或已过期');
    if (!newPassword || newPassword.length < 6) throw new BadRequestException('新密码长度不能少于 6 位');
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await this.users.save(user);
    await this.revokeAllForUser(user.id);
    return { success: true };
  }

  async validateUser(account: string, password: string): Promise<User> {
    const user = await this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .leftJoinAndSelect('u.roles', 'r')
      .leftJoinAndSelect('r.permissions', 'p')
      .where('u.username = :a OR u.email = :a', { a: account })
      .andWhere('u.deletedAt IS NULL')
      .getOne();
    if (!user || user.status !== 'active') throw new UnauthorizedException('账号或密码错误');
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('账号或密码错误');
    return user;
  }

  async issueTokens(user: User) {
    if ((user.permissions || []).length === 0) {
      throw new ForbiddenException('该账号无权访问管理后台，请联系管理员');
    }
    const payload = { sub: user.id, username: user.username };
    const accessToken = await this.jwt.signAsync(payload, {
      secret: this.config.jwt.accessSecret,
      expiresIn: this.config.jwt.accessTtl,
    });
    const refreshToken = randomBytes(48).toString('hex');
    const tokenHash = this.hash(refreshToken);
    const expiresAt = new Date(Date.now() + this.parseTtlMs(this.config.jwt.refreshTtl));
    await this.tokens.save(this.tokens.create({ tokenHash, userId: user.id, expiresAt }));
    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        username: user.username,
        nickname: user.nickname,
        avatar: user.avatar,
        roles: (user.roles || []).map((r) => r.code),
        permissions: user.permissions,
      },
    };
  }

  async refresh(oldToken: string) {
    const tokenHash = this.hash(oldToken);
    const record = await this.tokens.createQueryBuilder('t')
      .leftJoinAndSelect('t.user', 'u')
      .leftJoinAndSelect('u.roles', 'r')
      .leftJoinAndSelect('r.permissions', 'p')
      .where('t.tokenHash = :tokenHash', { tokenHash })
      .getOne();
    if (!record || record.revokedAt || record.expiresAt < new Date() || !record.user) {
      throw new UnauthorizedException('刷新令牌无效或已过期');
    }
    record.revokedAt = new Date();
    await this.tokens.save(record);
    return this.issueTokens(record.user);
  }

  async logout(token: string) {
    const record = await this.tokens.findOne({ where: { tokenHash: this.hash(token) } });
    if (record) { record.revokedAt = new Date(); await this.tokens.save(record); }
    return { success: true };
  }

  async revokeAllForUser(userId: number) {
    await this.tokens.createQueryBuilder()
      .update(RefreshToken).set({ revokedAt: new Date() })
      .where('userId = :userId AND revokedAt IS NULL', { userId }).execute();
  }

  async changePassword(userId: number, oldPwd: string, newPwd: string) {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('用户不存在');
    if (!newPwd || newPwd.length < 6) throw new BadRequestException('新密码长度不能少于 6 位');
    if (!(await bcrypt.compare(oldPwd, user.passwordHash))) throw new BadRequestException('原密码错误');
    user.passwordHash = await bcrypt.hash(newPwd, 10);
    await this.users.save(user);
    await this.revokeAllForUser(userId);
    return { success: true };
  }

  async me(userId: number) {
    const user = await this.users.createQueryBuilder('u')
      .leftJoinAndSelect('u.avatar', 'a')
      .leftJoinAndSelect('u.roles', 'r')
      .leftJoinAndSelect('r.permissions', 'p')
      .where('u.id = :id', { id: userId })
      .getOne();
    if (!user) throw new UnauthorizedException('用户不存在');
    return {
      id: user.id, username: user.username, nickname: user.nickname,
      email: user.email, bio: user.bio, avatar: user.avatar,
      roles: (user.roles || []).map((r) => r.code), permissions: user.permissions,
    };
  }

  private hash(token: string) { return createHash('sha256').update(token).digest('hex'); }
}