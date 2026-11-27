import { Controller, Get, Param, Post, Delete, Query, UseInterceptors, UploadedFiles, UseGuards, Res } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiOperation, ApiTags, ApiConsumes } from '@nestjs/swagger';
import { Response } from 'express';
import { AssetService } from './asset.service';
import { AuditLog, CurrentUser, JwtAuthGuard, Public, RequirePermission } from '../../common/decorators';
import { User } from '../../entities/user.entity';

@ApiTags('媒体资源')
@Controller('asset')
export class AssetController {
  constructor(private assets: AssetService) {}

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('asset.upload')
  @AuditLog({ action: '资源.上传', target: (_ctx, data) => (Array.isArray(data) ? `${data.length} 个文件` : '') })
  @Post('upload') @UseInterceptors(FilesInterceptor('files', 20))
  @ApiConsumes('multipart/form-data') @ApiOperation({ summary: '文件上传（单/批量）' })
  upload(@UploadedFiles() files: Express.Multer.File[], @CurrentUser() user: User) {
    return this.assets.upload(files, user.id);
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @Get()
  @ApiOperation({ summary: '资源列表（支持分页/搜索/类型过滤）' })
  list(
    @Query('page') page = 1,
    @Query('pageSize') pageSize = 20,
    @Query('keyword') keyword?: string,
    @Query('type') type?: string,
  ) {
    return this.assets.list(page, pageSize, keyword, type);
  }

  @Public() @Get(':id')
  @ApiOperation({ summary: '获取资源（兼容旧接口，重定向到 /getasset/:uuid）' })
  async findOne(@Param('id') id: number, @Query('size') size: string, @Res() res: Response) {
    try {
      const url = await this.assets.getAccessUrlById(id, size);
      res.redirect(302, url);
    } catch (e) {
      res.status(404).json({ code: 1004, msg: '资源不存在', data: null, timestamp: Date.now() });
    }
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @Delete(':id')
  @AuditLog('资源.删除')
  @ApiOperation({ summary: '删除资源' })
  remove(@Param('id') id: number, @CurrentUser() user: User) {
    return this.assets.remove(id, user.id, user.permissions.includes('*'));
  }
}