import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AppConfig {
  constructor(private cs: ConfigService) {}
  get port() { return this.cs.get<number>('PORT', 3003); }
  get apiPrefix() { return this.cs.get<string>('API_PREFIX', 'api'); }
  get apiVersion() { return this.cs.get<string>('API_VERSION', 'v1'); }
  get db() {
    return {
      type: 'postgres' as const,
      host: this.cs.get<string>('DATABASE_HOST', 'localhost'),
      port: this.cs.get<number>('DATABASE_PORT', 5432),
      username: this.cs.get<string>('DATABASE_USER', 'dev'),
      password: this.cs.get<string>('DATABASE_PASSWORD', ''),
      database: this.cs.get<string>('DATABASE_NAME', 'vibepress_dev'),
      synchronize: this.cs.get<string>('DATABASE_SYNCHRONIZE', 'false') === 'true',
      logging: this.cs.get<string>('DATABASE_LOGGING', 'false') === 'true',
    };
  }
  get jwt() {
    return {
      accessSecret: this.cs.get<string>('JWT_ACCESS_SECRET', ''),
      accessTtl: this.cs.get<string>('JWT_ACCESS_TTL', '2h'),
      refreshSecret: this.cs.get<string>('JWT_REFRESH_SECRET', ''),
      refreshTtl: this.cs.get<string>('JWT_REFRESH_TTL', '7d'),
    };
  }
  get uploadDir() { return this.cs.get<string>('UPLOAD_DIR', './uploads'); }
  get redis() {
    return {
      enabled: this.cs.get<string>('REDIS_ENABLED', 'false') === 'true',
      url: this.cs.get<string>('REDIS_URL', ''),
      prefix: this.cs.get<string>('REDIS_PREFIX', 'vp:'),
    };
  }
  get cacheTtl() {
    const num = (key: string, def: number) => {
      const v = Number(this.cs.get<string>(key, String(def)));
      return Number.isFinite(v) && v > 0 ? v : def;
    };
    return {
      long: num('CACHE_TTL_LONG', 600),
      medium: num('CACHE_TTL_MEDIUM', 300),
      short: num('CACHE_TTL_SHORT', 120),
      runtime: num('CACHE_TTL_RUNTIME', 60),
    };
  }
  get corsOrigins() { return this.cs.get<string>('CORS_ORIGINS', '').split(',').filter(Boolean); }
  get mailEnabled() { return Boolean(this.cs.get<string>('SMTP_USER', '')); }
  get totp() {
    const tolerance = Number(this.cs.get<number>('TOTP_TIME_TOLERANCE', 1));
    return {
      timeToleranceMinutes: Number.isFinite(tolerance) && tolerance >= 0 ? tolerance : 1,
    };
  }
}