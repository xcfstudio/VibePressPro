import { Module } from '@nestjs/common';
import { SettingModule } from '../setting/setting.module';
import { AiService } from './ai.service';
import { AiController } from './ai.controller';

@Module({
  imports: [SettingModule],
  controllers: [AiController],
  providers: [AiService],
  exports: [AiService],
})
export class AiModule {}