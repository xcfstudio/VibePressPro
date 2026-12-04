import { Controller, Get, Delete, Query, Param, Body, BadRequestException } from '@nestjs/common';
import { CacheService } from '../../common/redis/cache.service';
import { RequirePermission, AuditLog } from '../../common/decorators';

const tryDecode = (v: string) => {
  try { return decodeURIComponent(v); } catch { return v; }
};

@Controller('cache')
@RequirePermission('cache.manage')
export class CacheController {
  constructor(private readonly cache: CacheService) {}

  @Get('status')
  status() {
    return this.cache.getStatus();
  }

  @Get('overview')
  overview() {
    return this.cache.getOverview();
  }

  @Get('keys')
  keys(@Query('filter') filter = '', @Query('cursor') cursor = '0', @Query('count') count?: string) {
    const c = count ? parseInt(count, 10) : 100;
    return this.cache.listKeys(filter || '', cursor || '0', Number.isFinite(c) ? c : 100);
  }

  @Get('keys/preview')
  preview(@Query('key') key: string) {
    if (!key) throw new BadRequestException('key 不能为空');
    return this.cache.previewKey(tryDecode(key));
  }

  @Delete('keys/:key')
  @AuditLog({
    action: '缓存.删除Key',
    target: (ctx) => tryDecode(ctx.switchToHttp().getRequest().params.key),
  })
  async deleteKey(@Param('key') key: string) {
    const k = tryDecode(key);
    const success = await this.cache.adminDeleteKey(k);
    return { success, key: k };
  }

  @Delete('namespace/:ns')
  @AuditLog({
    action: '缓存.清空命名空间',
    target: (ctx) => tryDecode(ctx.switchToHttp().getRequest().params.ns),
  })
  async deleteNamespace(@Param('ns') ns: string) {
    const n = tryDecode(ns);
    const deleted = await this.cache.adminDeleteNamespace(n);
    return { success: true, namespace: n, deleted };
  }

  @Delete('flush')
  @AuditLog({ action: '缓存.清空全部', target: () => 'ALL' })
  async flush(@Body() body: { confirm?: boolean }) {
    if (!body?.confirm) throw new BadRequestException('清空全部缓存需确认（confirm=true）');
    const deleted = await this.cache.adminFlushAll();
    return { success: true, deleted };
  }
}