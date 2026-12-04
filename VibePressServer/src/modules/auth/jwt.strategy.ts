import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../entities/user.entity';
import { AppConfig } from '../../config/app.config';
import { CacheService } from '../../common/redis/cache.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @InjectRepository(User) private users: Repository<User>,
    config: AppConfig,
    private cache: CacheService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.jwt.accessSecret,
    });
  }

  async validate(payload: { sub: number }) {
    const user = await this.cache.getOrSet(`user:${payload.sub}`, this.cache.ttl.medium, async () => {
      const u = await this.users.findOne({ where: { id: payload.sub } });
      if (!u) return null;
      return { ...u, permissions: u.permissions, isAdmin: u.isAdmin };
    });
    if (!user || user.status !== 'active') throw new UnauthorizedException('登录状态已失效');
    return user;
  }
}