import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Comment } from '../../entities/comment.entity';
import { Notification } from '../../entities/notification.entity';
import { Setting } from '../../entities/setting.entity';
import { SensitiveWord } from '../../entities/notification.entity';
import { User } from '../../entities/user.entity';
import { AiModule } from '../ai/ai.module';
import { AiAuditModule } from '../ai-audit/ai-audit.module';
import { CommentService } from './comment.service';
import { CommentController } from './comment.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Comment, Notification, Setting, SensitiveWord, User]), AiModule, AiAuditModule],
  controllers: [CommentController],
  providers: [CommentService],
})
export class CommentModule {}