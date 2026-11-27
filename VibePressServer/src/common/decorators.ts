import { SetMetadata, createParamDecorator, ExecutionContext, Injectable, CanActivate, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../entities/user.entity';
import { AppConfig } from '../config/app.config';

export const IS_PUBLIC_KEY = 'isPublic';
export const PERMISSIONS_KEY = 'permissions';
export const SKIP_RESPONSE_KEY = 'skipResponse';
export const AUDIT_KEY = 'audit';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
export const RequirePermission = (...permissions: string[]) => SetMetadata(PERMISSIONS_KEY, permissions);
export const SkipResponse = () => SetMetadata(SKIP_RESPONSE_KEY, true);

export interface AuditMeta {
  action: string;
  target?: string | ((ctx: ExecutionContext, data: any) => string);
  targetField?: string;
  includeBody?: boolean;
  stripKeys?: string[];
}
export const AuditLog = (meta: AuditMeta | string) =>
  SetMetadata(AUDIT_KEY, typeof meta === 'string' ? { action: meta } : meta);

export const CurrentUser = createParamDecorator((data: string | undefined, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest();
  const user = request.user;
  return data ? user?.[data] : user;
});

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) { super(); }
  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [context.getHandler(), context.getClass()]);
    if (isPublic) return true;
    return super.canActivate(context);
  }
}

@Injectable()
export class OptionalAuthGuard implements CanActivate {
  constructor(
    private jwt: JwtService,
    @InjectRepository(User) private users: Repository<User>,
    private config: AppConfig,
  ) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    if (req.optionalUser) return true;
    const auth = req.headers.authorization;
    if (auth?.startsWith('Bearer ')) {
      try {
        const payload = await this.jwt.verifyAsync(auth.slice(7), {
          secret: this.config.jwt.accessSecret,
        });
        const user = await this.users.findOne({ where: { id: payload.sub } });
        if (user && user.status === 'active') req.optionalUser = user;
      } catch { /* 匿名放行 */ }
    }
    return true;
  }
}

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private reflector: Reflector) {}
  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);
    if (!required || required.length === 0) return true;
    const { user } = context.switchToHttp().getRequest();
    if (!user) throw new UnauthorizedException('请先登录');
    const perms: string[] = user.permissions || [];
    if (perms.includes('*') || required.some((p) => perms.includes(p))) return true;
    throw new ForbiddenException('无权限执行该操作');
  }
}