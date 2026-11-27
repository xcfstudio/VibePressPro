import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { CommentService } from './comment.service';
import { AiAuditService } from '../ai-audit/ai-audit.service';
import { AuditLog, CurrentUser, JwtAuthGuard, OptionalAuthGuard, Public, RequirePermission } from '../../common/decorators';
import { User } from '../../entities/user.entity';

@ApiTags('评论')
@Controller('comment')
export class CommentController {
  constructor(private comments: CommentService, private aiAudit: AiAuditService) {}

  @Public() @Get('recent')
  @ApiOperation({ summary: '最新评论（公开，供首页侧栏）' })
  recent(@Query('limit') limit = 5) { return this.comments.recent(Number(limit) || 5); }

  @Public() @Get()
  @ApiOperation({ summary: '文章评论列表' })
  list(
    @Query('postId') postId: number,
    @Query('page') page = 1,
    @Query('pageSize') pageSize = 20,
    @Query('flat') flat?: string,
  ) {
    return this.comments.list(postId, page, pageSize, flat === 'true');
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('comment.review')
  @Get('admin/list') @ApiOperation({ summary: '后台评论列表' })
  adminList(@Query('page') page = 1, @Query('pageSize') pageSize = 20, @Query('status') status?: string) {
    return this.comments.adminList(page, pageSize, status);
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('comment.review')
  @Get('ai-logs') @ApiOperation({ summary: '评论 AI 审核日志（不合规）' })
  aiLogs(@Query('page') page = 1, @Query('pageSize') pageSize = 20, @Query('aiStatus') aiStatus?: string) {
    return this.aiAudit.list('comment', Number(page) || 1, Number(pageSize) || 20, aiStatus);
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('comment.review')
  @AuditLog('评论AI日志.清空')
  @Delete('ai-logs') @ApiOperation({ summary: '清空评论 AI 审核日志' })
  clearAiLogs() { return this.aiAudit.clear('comment'); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('comment.review')
  @AuditLog('评论.批量审核')
  @Patch('batch/review') @ApiOperation({ summary: '批量审核' })
  batch(@Body() body: { ids: number[]; status: 'approved' | 'rejected' }) {
    return this.comments.batchReview(body.ids, body.status);
  }

  @Public() @UseGuards(OptionalAuthGuard) @Post()
  @ApiOperation({ summary: '发表评论' })
  create(@Body() dto: any, @Req() req: Request) {
    return this.comments.create(dto, (req as any).optionalUser, req.ip || '', req.headers['user-agent'] || '');
  }

  @Public() @UseGuards(OptionalAuthGuard) @Post(':id/reply')
  @ApiOperation({ summary: '回复评论' })
  reply(@Param('id') id: number, @Body() dto: any, @Req() req: Request) {
    return this.comments.reply(id, dto, (req as any).optionalUser, req.ip || '', req.headers['user-agent'] || '');
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @Delete(':id')
  @AuditLog('评论.删除')
  @ApiOperation({ summary: '删除评论' })
  remove(@Param('id') id: number, @CurrentUser() user: User) { return this.comments.remove(id, user); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('comment.review')
  @AuditLog('评论.审核')
  @Patch(':id/review') @ApiOperation({ summary: '审核评论' })
  review(@Param('id') id: number, @Body() body: { status: 'approved' | 'rejected' }) {
    return this.comments.review(id, body.status);
  }
}