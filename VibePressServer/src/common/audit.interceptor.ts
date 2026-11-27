import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AUDIT_KEY, AuditMeta } from './decorators';
import { AuditLog } from '../entities/misc.entity';

const SENSITIVE_KEYS = ['password', 'oldpassword', 'newpassword', 'token', 'secret', 'authorization', 'cookie'];

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private reflector: Reflector,
    @InjectRepository(AuditLog) private audits: Repository<AuditLog>,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const meta = this.reflector.getAllAndOverride<AuditMeta>(AUDIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!meta) return next.handle();
    return next.handle().pipe(
      tap((data) => {
        void this.record(context, meta, data).catch(() => undefined);
      }),
    );
  }

  private async record(ctx: ExecutionContext, meta: AuditMeta, data: any) {
    const req = ctx.switchToHttp().getRequest();
    const user = req.user || req.optionalUser;
    const operatorId: number | null = user?.id ?? null;
    const operatorName = (
      user?.username ||
      user?.nickname ||
      data?.user?.username ||
      req.body?.account ||
      req.body?.username ||
      req.body?.email ||
      (operatorId ? `用户#${operatorId}` : '匿名')
    ).toString();

    let target = '';
    if (typeof meta.target === 'function') {
      try { target = String(meta.target(ctx, data) ?? ''); } catch { target = ''; }
    } else if (meta.target) {
      target = meta.target;
    } else if (meta.targetField && data && typeof data === 'object') {
      target = String(data[meta.targetField] ?? '');
    } else if (data && typeof data === 'object' && !Array.isArray(data) && data.id != null) {
      target = `#${data.id}`;
    } else if (req.params && Object.keys(req.params).length) {
      target = Object.entries(req.params).map(([k, v]) => (k === 'id' ? `#${v}` : `${k}=${v}`)).join(',');
    }

    const detail: any = {};
    if (meta.includeBody !== false && req.body && typeof req.body === 'object' && Object.keys(req.body).length) {
      detail.body = this.stripSensitive(req.body, meta.stripKeys);
    }
    if (req.query && typeof req.query === 'object' && Object.keys(req.query).length) {
      detail.query = req.query;
    }
    if (req.params && Object.keys(req.params).length) {
      detail.params = req.params;
    }

    try {
      await this.audits.save(this.audits.create({
        operatorId,
        operatorName: operatorName.slice(0, 64),
        action: meta.action.slice(0, 128),
        target: target.slice(0, 128),
        detail,
        ip: (req.ip || '').toString().slice(0, 64),
      }));
    } catch {
      // 审计写入失败不影响主业务流程
    }
  }

  private stripSensitive(obj: any, extra?: string[]): any {
    const extraLower = (extra || []).map((k) => k.toLowerCase());
    const isSensitive = (k: string) => {
      const lk = k.toLowerCase();
      if (SENSITIVE_KEYS.some((s) => lk.includes(s))) return true;
      return extraLower.includes(lk);
    };
    const walk = (v: any): any => {
      if (v === null || typeof v !== 'object') return v;
      if (Array.isArray(v)) return v.map(walk);
      const out: any = {};
      for (const [k, val] of Object.entries(v)) {
        if (isSensitive(k)) continue;
        out[k] = walk(val);
      }
      return out;
    };
    return walk(obj);
  }
}