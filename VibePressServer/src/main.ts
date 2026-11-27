import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import * as cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { ResponseInterceptor } from './common/response.interceptor';
import { AuditInterceptor } from './common/audit.interceptor';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule, { bufferLogs: false });
  const config = app.get(ConfigService);

  const trustProxyRaw = config.get<string>('TRUST_PROXY', '1');
  const trustProxy = trustProxyRaw === 'true' ? true : trustProxyRaw === 'false' ? false : Number(trustProxyRaw);
  const expressApp = app.getHttpAdapter().getInstance() as { set: (name: string, value: unknown) => void };
  expressApp.set('trust proxy', trustProxy);

  const nodeEnv = config.get<string>('NODE_ENV', 'development');

  const prefix = config.get<string>('API_PREFIX', 'api');
  const version = config.get<string>('API_VERSION', 'v1');
  app.setGlobalPrefix(`${prefix}/${version}`, {
    exclude: ['health', 'health/ready'],
  });

  app.use(cookieParser());

  const origins = config.get<string>('CORS_ORIGINS', '').split(',').filter(Boolean);
  app.enableCors({
    origin: origins.length ? origins : true,
    credentials: true,
  });

  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: false,
    transform: true,
    transformOptions: { enableImplicitConversion: true },
  }));
  app.useGlobalFilters(new AllExceptionsFilter());
  // 注册顺序：Response 在外层负责统一包装，Audit 在内层可拿到 handler 原始返回值
  app.useGlobalInterceptors(app.get(ResponseInterceptor), app.get(AuditInterceptor));

  // Swagger（含 docs-json）：生产环境默认禁用，避免对外暴露 API 结构。
  // 可通过 SWAGGER_ENABLED=true/false 显式覆盖（未设置时按 NODE_ENV 推断）。
  const swaggerEnabledRaw = config.get<string>('SWAGGER_ENABLED');
  const swaggerEnabled = swaggerEnabledRaw !== undefined
    ? swaggerEnabledRaw === 'true'
    : nodeEnv !== 'production';
  if (swaggerEnabled) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('VibePress API')
      .setDescription('VibePress Headless CMS 后端 API 文档')
      .setVersion('1.0')
      .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'access-token')
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup(`${prefix}/docs`, app, document, {
      jsonDocumentUrl: `${prefix}/docs-json`,
    });
  }

  const port = config.get<number>('PORT', 3003);
  await app.listen(port);
  logger.log(`VibePressServer 已启动: http://localhost:${port} (NODE_ENV=${nodeEnv})`);
  if (swaggerEnabled) {
    logger.log(`Swagger: http://localhost:${port}/${prefix}/docs`);
  } else {
    logger.log('Swagger 已禁用（生产环境不对外暴露 /api/docs 与 /api/docs-json）');
  }
  logger.log(`trust proxy: ${String(trustProxy)}（用于从 X-Forwarded-For 解析真实客户端 IP）`);
}
bootstrap();