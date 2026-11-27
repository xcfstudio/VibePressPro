import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SettingService } from './setting.service';
import { AuditLog, JwtAuthGuard, Public, RequirePermission } from '../../common/decorators';

@ApiTags('系统配置')
@Controller('setting')
export class SettingController {
  constructor(private settings: SettingService) {}

  @Public() @Get('public')
  @ApiOperation({ summary: '公开站点配置' })
  publicConfig() { return this.settings.getPublic(); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('setting.read')
  @Get() @ApiOperation({ summary: '全部配置' })
  all() { return this.settings.getAll(); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('setting.write')
  @AuditLog('配置.修改')
  @Put() @ApiOperation({ summary: '批量更新配置' })
  update(@Body() body: { settings: Array<{ key: string; value: any }> }) {
    return this.settings.update(body.settings || []);
  }
}