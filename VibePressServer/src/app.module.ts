import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { AppConfigModule } from './config/app.config.module';
import { RedisModule } from './common/redis/redis.module';
import { JwtAuthGuard, PermissionGuard } from './common/decorators';
import { AuthModule } from './modules/auth/auth.module';
import { UserModule } from './modules/user/user.module';
import { PostModule } from './modules/post/post.module';
import { TaxonomyModule } from './modules/taxonomy/taxonomy.module';
import { CommentModule } from './modules/comment/comment.module';
import { AssetModule } from './modules/asset/asset.module';
import { SettingModule } from './modules/setting/setting.module';
import { StatisticModule } from './modules/statistic/statistic.module';
import { SearchModule } from './modules/search/search.module';
import { MiscModule } from './modules/misc/misc.module';
import { FeaturedModule } from './modules/featured/featured.module';
import { CacheModule } from './modules/cache/cache.module';
import { AiModule } from './modules/ai/ai.module';
import { HealthModule } from './health/health.module';
import { AppTasks } from './tasks/app.tasks';
import { User } from './entities/user.entity';
import { Role } from './entities/role.entity';
import { Permission } from './entities/permission.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { Post } from './entities/post.entity';
import { Category } from './entities/category.entity';
import { Tag } from './entities/tag.entity';
import { Comment } from './entities/comment.entity';
import { Asset } from './entities/asset.entity';
import { Setting } from './entities/setting.entity';
import { StatVisitLog, StatPostDaily, StatSiteDaily } from './entities/stat.entity';
import { Notification, Subscriber, SensitiveWord } from './entities/notification.entity';
import { Link, LinkGroup, Page, AuditLog, Banner, Message } from './entities/misc.entity';
import { Featured } from './entities/featured.entity';
import { AiAuditLog } from './entities/ai-audit-log.entity';
import { RequestIdMiddleware, OptionalAuthMiddleware } from './common/middleware';
import { ResponseInterceptor } from './common/response.interceptor';
import { AuditInterceptor } from './common/audit.interceptor';

const entities = [
  User, Role, Permission, RefreshToken, Post, Category, Tag, Comment, Asset, Setting,
  StatVisitLog, StatPostDaily, StatSiteDaily, Notification, Subscriber, SensitiveWord, Link, LinkGroup, Page, AuditLog, Banner, Message,
  Featured, AiAuditLog,
];

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [`.env.${process.env.NODE_ENV || 'development'}`, '.env'],
    }),
    AppConfigModule,
    RedisModule,
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (cs: ConfigService) => ({
        secret: cs.get<string>('JWT_ACCESS_SECRET', ''),
        signOptions: { expiresIn: cs.get<string>('JWT_ACCESS_TTL', '2h') },
      }),
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (cs: ConfigService) => ({
        type: 'postgres',
        host: cs.get<string>('DATABASE_HOST', 'localhost'),
        port: cs.get<number>('DATABASE_PORT', 5432),
        username: cs.get<string>('DATABASE_USER', 'dev'),
        password: cs.get<string>('DATABASE_PASSWORD', ''),
        database: cs.get<string>('DATABASE_NAME', 'vibepress_dev'),
        synchronize: cs.get<string>('DATABASE_SYNCHRONIZE', 'false') === 'true',
        logging: cs.get<string>('DATABASE_LOGGING', 'false') === 'true',
        entities,
        retryAttempts: 5,
        retryDelay: 3000,
      }),
    }),
    TypeOrmModule.forFeature([User, AuditLog]),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
    AuthModule, UserModule, PostModule, TaxonomyModule, CommentModule,
    AssetModule, SettingModule, StatisticModule, SearchModule, MiscModule, FeaturedModule, CacheModule, AiModule, HealthModule,
  ],
  providers: [
    AppTasks,
    ResponseInterceptor,
    AuditInterceptor,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestIdMiddleware, OptionalAuthMiddleware).forRoutes('*');
  }
}