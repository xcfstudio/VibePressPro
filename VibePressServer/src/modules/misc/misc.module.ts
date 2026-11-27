import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Link, LinkGroup, Page, AuditLog, Banner, Message } from '../../entities/misc.entity';
import { Notification, Subscriber, SensitiveWord } from '../../entities/notification.entity';
import { Post } from '../../entities/post.entity';
import { MiscService } from './misc.service';
import { MiscController } from './misc.controller';
import { SettingModule } from '../setting/setting.module';
import { AiModule } from '../ai/ai.module';
import { AiAuditModule } from '../ai-audit/ai-audit.module';

@Module({
  imports: [TypeOrmModule.forFeature([Link, LinkGroup, Page, AuditLog, Notification, Subscriber, SensitiveWord, Post, Banner, Message]), SettingModule, AiModule, AiAuditModule],
  controllers: [MiscController],
  providers: [MiscService],
  exports: [MiscService],
})
export class MiscModule {}