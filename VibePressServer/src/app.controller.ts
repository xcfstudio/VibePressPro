import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AppService } from './app.service';
import { Public } from './common/decorators';

@ApiTags('根')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'API 基本信息' })
  getHello() {
    return {
      name: 'VibePress API',
      version: '1.0.0',
      docs: '/api/v1/docs',
      health: '/api/v1/health',
      time: new Date().toISOString(),
    };
  }
}