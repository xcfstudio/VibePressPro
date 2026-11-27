import { Body, Controller, Delete, Get, Param, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { StatisticService } from './statistic.service';
import { AuditLog, JwtAuthGuard, Public, RequirePermission, SkipResponse } from '../../common/decorators';

@ApiTags('统计')
@Controller('stat')
export class StatisticController {
  constructor(private stats: StatisticService) {}

  @Public() @Post('post/:id/view')
  @ApiOperation({ summary: '上报文章阅读' })
  view(@Param('id') id: number, @Req() req: Request) {
    return this.stats.recordView(id, req.ip || '', req.headers['user-agent'] || '', null);
  }

  @Public() @Get('post/:id')
  @ApiOperation({ summary: '单篇文章统计' })
  postStat(@Param('id') id: number) { return this.stats.postStat(id); }

  @Public()
  @Get('site/public') @ApiOperation({ summary: '站点概览（公开，仅非敏感数字）' })
  overviewPublic() { return this.stats.siteOverviewPublic(); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('stat.read')
  @Get('site') @ApiOperation({ summary: '站点概览' })
  overview() { return this.stats.siteOverview(); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('stat.read')
  @Get('log') @ApiOperation({ summary: '访问日志' })
  logs(@Query('page') page = 1, @Query('pageSize') pageSize = 20) { return this.stats.logList(page, pageSize); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('stat.read')
  @SkipResponse()
  @Get('log/export') @ApiOperation({ summary: '导出访问日志（CSV）' })
  exportLogs(@Res() res: Response) { return this.stats.exportLogsCsv(res); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('stat.read')
  @AuditLog('访问日志.清空')
  @Delete('log') @ApiOperation({ summary: '清空访问日志' })
  clearLogs() { return this.stats.clearLogs(); }
}