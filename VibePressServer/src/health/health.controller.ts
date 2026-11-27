import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Public, RequirePermission } from '../common/decorators';

@ApiTags('健康检查')
@Controller('health')
export class HealthController {
  constructor(@InjectDataSource() private ds: DataSource) {}

  @Public() @Get()
  @ApiOperation({ summary: '存活检查（liveness）' })
  live() { return { status: 'ok', time: new Date().toISOString() }; }

  @Public() @Get('ready')
  @ApiOperation({ summary: '就绪检查（readiness，含依赖状态）' })
  async ready() {
    let database = 'down';
    try { await this.ds.query('SELECT 1'); database = 'up'; } catch { /* down */ }
    const status = database === 'up' ? 'ok' : 'degraded';
    return { status, database, storage: 'local', time: new Date().toISOString() };
  }
}