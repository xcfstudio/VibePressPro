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
    return this.stats.recordView(id, req.ip || '', req.headers['user-agent'] || '', (req as any).optionalUser?.id ?? null);
  }

  @Public() @Post('page/view')
  @ApiOperation({ summary: '上报页面访问（首页/列表页等非文章页）' })
  pageView(@Body() body: { path?: string }, @Req() req: Request) {
    return this.stats.recordPageView(body?.path || '/', req.ip || '', req.headers['user-agent'] || '', (req as any).optionalUser?.id ?? null);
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
  @Get('site/trend') @ApiOperation({ summary: '站点访问趋势（近 N 天 PV/UV）' })
  trend(@Query('days') days: string) { return this.stats.siteTrend(Number(days) || 7); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('stat.read')
  @Get('log') @ApiOperation({ summary: '访问日志' })
  logs(@Query() q: any) {
    return this.stats.logList({
      path: q.path, ip: q.ip, userId: q.userId, postId: q.postId,
      startDate: q.startDate, endDate: q.endDate, page: q.page, pageSize: q.pageSize,
    });
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('stat.read')
  @SkipResponse()
  @Get('log/export') @ApiOperation({ summary: '导出访问日志（CSV）' })
  exportLogs(@Query() q: any, @Res() res: Response) {
    return this.stats.exportLogsCsv(res, {
      path: q.path, ip: q.ip, userId: q.userId, postId: q.postId,
      startDate: q.startDate, endDate: q.endDate,
    });
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('stat.read')
  @AuditLog('访问日志.清空')
  @Delete('log') @ApiOperation({ summary: '清空访问日志' })
  clearLogs() { return this.stats.clearLogs(); }
}