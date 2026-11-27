import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiAuditLog } from '../../entities/ai-audit-log.entity';
import { AiAuditService } from './ai-audit.service';

@Module({
  imports: [TypeOrmModule.forFeature([AiAuditLog])],
  providers: [AiAuditService],
  exports: [AiAuditService],
})
export class AiAuditModule {}