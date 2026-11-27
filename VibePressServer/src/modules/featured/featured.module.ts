import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Featured } from '../../entities/featured.entity';
import { Post } from '../../entities/post.entity';
import { Role } from '../../entities/role.entity';
import { Permission } from '../../entities/permission.entity';
import { FeaturedService } from './featured.service';
import { FeaturedController } from './featured.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Featured, Post, Role, Permission])],
  controllers: [FeaturedController],
  providers: [FeaturedService],
  exports: [FeaturedService],
})
export class FeaturedModule {}