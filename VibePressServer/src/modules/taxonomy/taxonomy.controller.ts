import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TaxonomyService } from './taxonomy.service';
import { AuditLog, JwtAuthGuard, Public, RequirePermission } from '../../common/decorators';

@ApiTags('分类与标签')
@Controller()
export class TaxonomyController {
  constructor(private taxonomy: TaxonomyService) {}

  @Public() @Get('category')
  @ApiOperation({ summary: '分类列表（树形）' })
  categories() { return this.taxonomy.listCategories(); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('category.write')
  @AuditLog('分类.创建')
  @Post('category') @ApiOperation({ summary: '新增分类' })
  createCategory(@Body() dto: any) { return this.taxonomy.createCategory(dto); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('category.write')
  @AuditLog('分类.修改')
  @Put('category/:id') @ApiOperation({ summary: '修改分类' })
  updateCategory(@Param('id') id: number, @Body() dto: any) { return this.taxonomy.updateCategory(id, dto); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('category.write')
  @AuditLog('分类.删除')
  @Delete('category/:id') @ApiOperation({ summary: '删除分类' })
  removeCategory(@Param('id') id: number) { return this.taxonomy.removeCategory(id); }

  @Public() @Get('tag')
  @ApiOperation({ summary: '标签列表（含计数）' })
  tags() { return this.taxonomy.listTags(); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('tag.write')
  @AuditLog('标签.创建')
  @Post('tag') @ApiOperation({ summary: '创建标签' })
  createTag(@Body() dto: any) { return this.taxonomy.createTag(dto); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('tag.write')
  @AuditLog('标签.修改')
  @Put('tag/:id') @ApiOperation({ summary: '修改标签' })
  updateTag(@Param('id') id: number, @Body() dto: any) { return this.taxonomy.updateTag(id, dto); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('tag.write')
  @AuditLog('标签.删除')
  @Delete('tag/:id') @ApiOperation({ summary: '删除标签' })
  removeTag(@Param('id') id: number) { return this.taxonomy.removeTag(id); }
}