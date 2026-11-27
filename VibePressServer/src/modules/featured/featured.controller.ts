import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FeaturedService } from './featured.service';
import { AuditLog, JwtAuthGuard, Public, RequirePermission } from '../../common/decorators';

@ApiTags('精选推荐')
@Controller('featured')
export class FeaturedController {
  constructor(private service: FeaturedService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: '精选推荐列表（公开）' })
  list() {
    return this.service.list();
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard)
  @RequirePermission('featured.write')
  @Get('admin')
  @ApiOperation({ summary: '精选管理列表' })
  adminList() {
    return this.service.adminList();
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard)
  @RequirePermission('featured.write')
  @AuditLog('精选.添加')
  @Post('admin')
  @ApiOperation({ summary: '添加精选' })
  add(@Body() body: { postId: number; label?: string; note?: string }) {
    return this.service.add(body);
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard)
  @RequirePermission('featured.write')
  @AuditLog('精选.更新')
  @Patch('admin/:id')
  @ApiOperation({ summary: '更新精选' })
  update(@Param('id') id: number, @Body() body: { label?: string; note?: string; sort?: number }) {
    return this.service.update(id, body);
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard)
  @RequirePermission('featured.write')
  @AuditLog('精选.移除')
  @Delete('admin/:id')
  @ApiOperation({ summary: '移除精选' })
  remove(@Param('id') id: number) {
    return this.service.remove(id);
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard)
  @RequirePermission('featured.write')
  @AuditLog('精选.排序')
  @Post('admin/sort')
  @ApiOperation({ summary: '批量排序' })
  sort(@Body() body: { ids: number[] }) {
    return this.service.reorder(body.ids || []);
  }
}