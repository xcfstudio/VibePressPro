import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, UseGuards, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { MiscService } from './misc.service';
import { AiAuditService } from '../ai-audit/ai-audit.service';
import { AuditLog, CurrentUser, JwtAuthGuard, Public, RequirePermission } from '../../common/decorators';
import { User } from '../../entities/user.entity';

@ApiTags('友链/单页/通知/订阅/RSS/运维')
@Controller()
export class MiscController {
  constructor(private misc: MiscService, private aiAudit: AiAuditService) {}

  // --- Link ---
  @Public() @Get('link')
  @ApiOperation({ summary: '友链列表（按分组）' })
  links() { return this.misc.listLinks(); }
  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('link.write')
  @AuditLog('友链.新增')
  @Post('link') @ApiOperation({ summary: '新增友链' })
  saveLink(@Body() dto: any) { return this.misc.saveLink(dto); }
  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('link.write')
  @AuditLog('友链.排序')
  @Put('link/sort') @ApiOperation({ summary: '批量调整友链顺序/分组' })
  sortLinks(@Body() body: { orders: Array<{ id: number; sort: number; groupId?: number | null }> }) {
    return this.misc.sortLinks(body.orders);
  }
  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('link.write')
  @AuditLog('友链.修改')
  @Put('link/:id') @ApiOperation({ summary: '修改友链' })
  updateLink(@Param('id') id: number, @Body() dto: any) { return this.misc.saveLink(dto, id); }
  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('link.write')
  @AuditLog('友链.删除')
  @Delete('link/:id') @ApiOperation({ summary: '删除友链' })
  removeLink(@Param('id') id: number) { return this.misc.removeLink(id); }

  // --- LinkGroup ---
  @Public() @Get('link/groups')
  @ApiOperation({ summary: '友链分组列表' })
  groups() { return this.misc.listGroups(); }
  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('link.write')
  @AuditLog('分组.新增')
  @Post('link/group') @ApiOperation({ summary: '新增分组' })
  saveGroup(@Body() dto: any) { return this.misc.saveGroup(dto); }
  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('link.write')
  @AuditLog('分组.修改')
  @Put('link/group/:id') @ApiOperation({ summary: '修改分组' })
  updateGroup(@Param('id') id: number, @Body() dto: any) { return this.misc.saveGroup(dto, id); }
  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('link.write')
  @AuditLog('分组.删除')
  @Delete('link/group/:id') @ApiOperation({ summary: '删除分组' })
  removeGroup(@Param('id') id: number) { return this.misc.removeGroup(id); }
  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('link.write')
  @AuditLog('分组.排序')
  @Put('link/groups/sort') @ApiOperation({ summary: '批量调整分组顺序' })
  sortGroups(@Body() body: { orders: Array<{ id: number; sort: number }> }) {
    return this.misc.sortGroups(body.orders);
  }

  // --- Page ---
  @Public() @Get('page')
  @ApiOperation({ summary: '单页列表' })
  pages() { return this.misc.listPages(); }
  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('page.read')
  @Get('page/admin/list') @ApiOperation({ summary: '后台单页列表' })
  allPages() { return this.misc.allPages(); }
  @Public() @Get('page/:slug')
  @ApiOperation({ summary: '单页详情' })
  page(@Param('slug') slug: string) { return this.misc.pageBySlug(slug); }
  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('page.write')
  @AuditLog('单页.创建')
  @Post('page') @ApiOperation({ summary: '创建单页' })
  savePage(@Body() dto: any) { return this.misc.savePage(dto); }
  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('page.write')
  @AuditLog('单页.修改')
  @Put('page/:id') @ApiOperation({ summary: '修改单页' })
  updatePage(@Param('id') id: number, @Body() dto: any) { return this.misc.savePage(dto, id); }
  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('page.write')
  @AuditLog('单页.删除')
  @Delete('page/:id') @ApiOperation({ summary: '删除单页' })
  removePage(@Param('id') id: number) { return this.misc.removePage(id); }

  // --- Notification ---
  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard)
  @Get('notification') @ApiOperation({ summary: '我的通知' })
  notifications(@CurrentUser() user: User, @Query('page') page = 1, @Query('pageSize') pageSize = 20) {
    return this.misc.myNotifications(user.id, page, pageSize);
  }
  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard)
  @Patch('notification/:id/read') @ApiOperation({ summary: '标记通知已读' })
  markRead(@Param('id') id: number, @CurrentUser() user: User) { return this.misc.markRead(id, user.id); }

  // --- Subscribe ---
  @Public() @Post('subscribe/email')
  @ApiOperation({ summary: '邮件订阅' })
  subscribe(@Body() dto: { email: string }) { return this.misc.subscribe(dto.email); }
  @Public() @Post('subscribe/unsubscribe')
  @ApiOperation({ summary: '取消订阅' })
  unsubscribe(@Body() dto: { token: string }) { return this.misc.unsubscribe(dto.token); }

  // --- RSS ---
  @Public() @Get('feed/rss')
  @ApiOperation({ summary: 'RSS Feed（XML）' })
  async rss(@Res() res: Response) {
    const xml = await this.misc.rssXml();
    res.type('application/rss+xml').send(xml);
  }

  // --- Admin tools ---
  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('admin.tools')
  @Get('admin/audit-log') @ApiOperation({ summary: '审计日志' })
  auditList(@Query('page') page = 1, @Query('pageSize') pageSize = 20) { return this.misc.auditList(page, pageSize); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('admin.tools')
  @Get('admin/sensitive') @ApiOperation({ summary: '敏感词列表' })
  sensitiveList(@Query('page') page = 1, @Query('pageSize') pageSize = 20, @Query('keyword') keyword = '') {
    return this.misc.listSensitive(Number(page) || 1, Number(pageSize) || 20, keyword);
  }
  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('admin.tools')
  @AuditLog('敏感词.新增')
  @Post('admin/sensitive') @ApiOperation({ summary: '添加敏感词' })
  sensitiveAdd(@Body() dto: { word: string; level?: number }) { return this.misc.saveSensitive(dto.word, dto.level); }
  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('admin.tools')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @AuditLog('敏感词.批量导入')
  @Post('admin/sensitive/batch') @ApiOperation({ summary: '批量导入敏感词' })
  sensitiveBatch(@Body() body: { words: Array<{ word: string; level?: number }> }) {
    return this.misc.batchSaveSensitive(body.words || []);
  }
  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('admin.tools')
  @AuditLog('敏感词.删除')
  @Delete('admin/sensitive/:id') @ApiOperation({ summary: '删除敏感词' })
  sensitiveRemove(@Param('id') id: number) { return this.misc.removeSensitive(id); }

  // --- Banner ---
  @Public() @Get('banner')
  @ApiOperation({ summary: '轮播图列表（公开，仅启用）' })
  banners() { return this.misc.listBanners(); }
  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('banner.write')
  @Get('banner/admin/list') @ApiOperation({ summary: '后台轮播图列表' })
  allBanners() { return this.misc.allBanners(); }
  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('banner.write')
  @AuditLog('轮播图.新增')
  @Post('banner') @ApiOperation({ summary: '新增轮播图' })
  saveBanner(@Body() dto: any) { return this.misc.saveBanner(dto); }
  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('banner.write')
  @AuditLog('轮播图.排序')
  @Put('banner/sort') @ApiOperation({ summary: '批量调整轮播图顺序' })
  sortBanners(@Body() body: { orders: Array<{ id: number; sort: number }> }) {
    return this.misc.sortBanners(body.orders);
  }
  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('banner.write')
  @AuditLog('轮播图.修改')
  @Put('banner/:id') @ApiOperation({ summary: '修改轮播图' })
  updateBanner(@Param('id') id: number, @Body() dto: any) { return this.misc.saveBanner(dto, id); }
  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('banner.write')
  @AuditLog('轮播图.删除')
  @Delete('banner/:id') @ApiOperation({ summary: '删除轮播图' })
  removeBanner(@Param('id') id: number) { return this.misc.removeBanner(id); }

  // --- Message (留言板) ---
  @Public() @Get('message')
  @ApiOperation({ summary: '留言板列表（公开，仅已通过）' })
  messages(@Query('page') page = 1, @Query('pageSize') pageSize = 10) {
    return this.misc.listMessages(page, pageSize);
  }

  @Public() @Post('message')
  @ApiOperation({ summary: '提交留言' })
  createMessage(@Body() dto: { authorName?: string; authorEmail?: string; content: string }, @Req() req: Request) {
    return this.misc.createMessage(dto, req.ip || '', req.headers['user-agent'] || '');
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('message.review')
  @Get('message/admin/list') @ApiOperation({ summary: '后台留言列表' })
  allMessages(@Query('page') page = 1, @Query('pageSize') pageSize = 20, @Query('status') status?: string) {
    return this.misc.allMessages(page, pageSize, status);
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('message.review')
  @Get('message/ai-logs') @ApiOperation({ summary: '留言 AI 审核日志（不合规）' })
  messageAiLogs(@Query('page') page = 1, @Query('pageSize') pageSize = 20, @Query('aiStatus') aiStatus?: string) {
    return this.aiAudit.list('message', Number(page) || 1, Number(pageSize) || 20, aiStatus);
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('message.review')
  @AuditLog('留言AI日志.清空')
  @Delete('message/ai-logs') @ApiOperation({ summary: '清空留言 AI 审核日志' })
  clearMessageAiLogs() { return this.aiAudit.clear('message'); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('message.review')
  @AuditLog('留言.审核')
  @Patch('message/:id/review') @ApiOperation({ summary: '审核留言' })
  reviewMessage(@Param('id') id: number, @Body() body: { status: 'approved' | 'rejected' }) {
    return this.misc.reviewMessage(id, body.status);
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('message.review')
  @AuditLog('留言.批量审核')
  @Patch('message/batch/review') @ApiOperation({ summary: '批量审核留言' })
  batchReviewMessage(@Body() body: { ids: number[]; status: 'approved' | 'rejected' }) {
    return this.misc.batchReviewMessages(body.ids, body.status);
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('message.review')
  @AuditLog('留言.删除')
  @Delete('message/:id') @ApiOperation({ summary: '删除留言' })
  removeMessage(@Param('id') id: number) { return this.misc.removeMessage(id); }
}