import { Controller, Get, Param, Query, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Response } from 'express';
import { AssetService } from './asset.service';
import { Public } from '../../common/decorators';

@ApiTags('媒体资源')
@Controller('getasset')
@SkipThrottle()
export class GetAssetController {
  constructor(private assets: AssetService) {}

  @Public()
  @Get(':uuid')
  @ApiOperation({ summary: '根据 UUID 获取文件（?size=sm|md|lg|original，默认 md）' })
  async stream(@Param('uuid') uuid: string, @Query('size') size: string, @Res() res: Response) {
    try {
      const info = await this.assets.findStreamable(uuid, size);
      res.setHeader('Content-Type', info.mime);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(info.originalName)}"`);
      return res.sendFile(info.filePath);
    } catch (e) {
      return res.status(404).send('Not Found');
    }
  }
}