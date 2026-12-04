import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { PostService } from './post.service';
import { CreatePostDto, QueryPostDto, UnlockDto, UpdatePostDto } from './dto/post.dto';
import { AuditLog, CurrentUser, JwtAuthGuard, Public, RequirePermission } from '../../common/decorators';
import { User } from '../../entities/user.entity';

@ApiTags('文章')
@Controller('post')
export class PostController {
  constructor(private posts: PostService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: '公开文章列表（分页/分类/标签/排序/搜索）' })
  findAll(@Query() q: QueryPostDto) { return this.posts.findPublic(q); }

  @Public()
  @Get('years')
  @ApiOperation({ summary: '有文章的年份列表（归档页筛选用）' })
  years() { return this.posts.getYears(); }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @Get('own/list')
  @ApiOperation({ summary: '我的文章（含草稿）' })
  own(@Query() q: QueryPostDto, @CurrentUser() user: User) { return this.posts.findOwn(q, user); }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @RequirePermission('stat.read', 'post.update:any')
  @Get('titles')
  @ApiOperation({ summary: '按文章 ID 批量取标题（轻量，日志反查用）' })
  titles(@Query('ids') ids: string) {
    return this.posts.getTitlesByIds((ids || '').split(',').map(Number));
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: '文章详情（id 或 slug）' })
  findOne(@Param('id') id: string, @Req() req: Request) {
    const unlockToken = req.headers['x-unlock-token'] as string | undefined;
    return this.posts.findOne(id, (req as any).optionalUser as User | undefined, unlockToken);
  }

  @Public()
  @Post(':id/unlock')
  @ApiOperation({ summary: '解锁密码文章' })
  unlock(@Param('id') id: number, @Body() dto: UnlockDto) {
    return this.posts.unlock(id, dto.password);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @RequirePermission('post.create')
  @Post('convert')
  @ApiOperation({ summary: '正文 HTML / Markdown 互转（编辑器模式切换用）' })
  convert(@Body() body: { html?: string; md?: string }) { return this.posts.convert(body); }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @RequirePermission('post.create')
  @AuditLog('文章.创建')
  @Post()
  @ApiOperation({ summary: '创建文章' })
  create(@Body() dto: CreatePostDto, @CurrentUser() user: User) { return this.posts.create(dto, user.id); }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @RequirePermission('post.update:own', 'post.update:any')
  @AuditLog('文章.修改')
  @Put(':id')
  @ApiOperation({ summary: '修改文章（作者限自己）' })
  update(@Param('id') id: number, @Body() dto: UpdatePostDto, @CurrentUser() user: User) {
    return this.posts.update(id, dto, user);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @RequirePermission('post.delete:any')
  @AuditLog('文章.删除')
  @Delete(':id')
  @ApiOperation({ summary: '删除文章（软删除）' })
  remove(@Param('id') id: number, @CurrentUser() user: User) { return this.posts.remove(id, user); }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @RequirePermission('post.top')
  @AuditLog('文章.置顶')
  @Patch(':id/top')
  @ApiOperation({ summary: '置顶/取消置顶' })
  top(@Param('id') id: number, @Body() body: { isTop: boolean }) { return this.posts.top(id, body.isTop); }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @RequirePermission('post.schedule')
  @AuditLog('文章.定时发布')
  @Patch(':id/schedule')
  @ApiOperation({ summary: '设置定时发布' })
  schedule(@Param('id') id: number, @Body() body: { publishedAt: string }, @CurrentUser() user: User) {
    return this.posts.schedule(id, body.publishedAt, user);
  }
}