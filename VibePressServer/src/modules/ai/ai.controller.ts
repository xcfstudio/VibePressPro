import { Controller, Post, Get, Put, Body, Req, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { AiService } from './ai.service';
import { SettingService } from '../setting/setting.service';
import { AuditLog, JwtAuthGuard, RequirePermission, SkipResponse } from '../../common/decorators';

@ApiTags('AI')
@Controller('ai')
export class AiController {
  constructor(private ai: AiService, private settings: SettingService) {}

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('setting.write')
  @Post('test') @ApiOperation({ summary: '测试 AI 连接' })
  test() { return this.ai.testConnection(); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('post.create')
  @Post('summary') @ApiOperation({ summary: 'AI 生成摘要' })
  async summary(@Body() body: { title?: string; contentHtml?: string }) {
    const text = await this.ai.generateSummary(body.title || '', body.contentHtml || '');
    return { summary: text };
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('post.create')
  @Post('seo') @ApiOperation({ summary: 'AI 生成 SEO 标题/描述' })
  async seo(@Body() body: { scene: 'title' | 'description'; title?: string; contentHtml?: string }) {
    const text = await this.ai.generateSeo(body.scene, body.title || '', body.contentHtml || '');
    return { text };
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('post.create')
  @Post('write') @SkipResponse() @ApiOperation({ summary: 'AI 写作（SSE 流式）' })
  async write(@Body() body: { prompt?: string }, @Req() req: Request, @Res() res: Response) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    const ctrl = new AbortController();
    req.on('close', () => ctrl.abort());
    try {
      await this.ai.writeStream(body.prompt || '', (text) => {
        res.write(`data: ${JSON.stringify({ content: text })}\n\n`);
      }, ctrl.signal, (text) => {
        res.write(`data: ${JSON.stringify({ thinking: text })}\n\n`);
      });
      res.write(`data: [DONE]\n\n`);
    } catch (e: any) {
      res.write(`data: ${JSON.stringify({ error: e?.message || String(e) })}\n\n`);
      res.write(`data: [DONE]\n\n`);
    } finally {
      res.end();
    }
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('post.create')
  @Post('polish') @SkipResponse() @ApiOperation({ summary: 'AI 润色（SSE 流式）' })
  async polish(@Body() body: { contentHtml?: string; instruction?: string }, @Req() req: Request, @Res() res: Response) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    const ctrl = new AbortController();
    req.on('close', () => ctrl.abort());
    try {
      await this.ai.polishStream(body.contentHtml || '', body.instruction || '', (text) => {
        res.write(`data: ${JSON.stringify({ content: text })}\n\n`);
      }, ctrl.signal, (text) => {
        res.write(`data: ${JSON.stringify({ thinking: text })}\n\n`);
      });
      res.write(`data: [DONE]\n\n`);
    } catch (e: any) {
      res.write(`data: ${JSON.stringify({ error: e?.message || String(e) })}\n\n`);
      res.write(`data: [DONE]\n\n`);
    } finally {
      res.end();
    }
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('setting.read')
  @Get('prompts') @ApiOperation({ summary: '获取提示词模板' })
  async getPrompts() {
    return (await this.settings.get('ai.prompts', {})) || {};
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('setting.write')
  @AuditLog('AI提示词.保存')
  @Put('prompts') @ApiOperation({ summary: '保存提示词模板' })
  async savePrompts(@Body() body: { prompts: Record<string, string> }) {
    await this.settings.update([{ key: 'ai.prompts', value: body.prompts || {} }]);
    return { success: true };
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('setting.write')
  @AuditLog('AI提示词.重置')
  @Post('prompts/reset') @ApiOperation({ summary: '重置提示词模板为默认值' })
  resetPrompts() { return this.settings.resetAiPrompts(); }
}