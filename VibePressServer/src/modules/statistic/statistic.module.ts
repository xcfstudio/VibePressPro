import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StatVisitLog, StatPostDaily, StatSiteDaily } from '../../entities/stat.entity';
import { Post } from '../../entities/post.entity';
import { Comment } from '../../entities/comment.entity';
import { User } from '../../entities/user.entity';
import { Setting } from '../../entities/setting.entity';
import { StatisticService } from './statistic.service';
import { StatisticController } from './statistic.controller';

@Module({
  imports: [TypeOrmModule.forFeature([StatVisitLog, StatPostDaily, StatSiteDaily, Post, Comment, User, Setting])],
  controllers: [StatisticController],
  providers: [StatisticService],
  exports: [StatisticService],
})
export class StatisticModule {}