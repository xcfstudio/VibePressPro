import { randomUUID } from 'crypto';
import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../entities/user.entity';
import { AppConfig } from '../config/app.config';

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const id = (req.headers['x-request-id'] as string) || randomUUID();
    (req as any).requestId = id;
    res.setHeader('X-Request-Id', id);
    next();
  }
}

@Injectable()
export class OptionalAuthMiddleware implements NestMiddleware {
  constructor(
    private jwt: JwtService,
    @InjectRepository(User) private users: Repository<User>,
    private config: AppConfig,
  ) {}
  async use(req: Request, res: Response, next: NextFunction) {
    const auth = req.headers.authorization;
    if (auth?.startsWith('Bearer ')) {
      try {
        const payload = await this.jwt.verifyAsync(auth.slice(7), {
          secret: this.config.jwt.accessSecret,
        });
        const user = await this.users.findOne({ where: { id: payload.sub } });
        if (user && user.status === 'active') (req as any).optionalUser = user;
      } catch { /* 静默：公开接口按匿名处理 */ }
    }
    next();
  }
}