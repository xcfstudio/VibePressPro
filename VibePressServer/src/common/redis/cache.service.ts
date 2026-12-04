import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { createHash } from 'crypto';
import { AppConfig } from '../../config/app.config';

@Injectable()
export class CacheService implements OnModuleDestroy {
  private readonly logger = new Logger('Cache');
  private client: Redis | null = null;
  private readonly prefix: string;

  constructor(private config: AppConfig) {
    const p = this.config.redis.prefix || 'vp:';
    this.prefix = p.endsWith(':') ? p : `${p}:`;
    if (!this.config.redis.enabled) {
      this.logger.log('Redis 未启用（REDIS_ENABLED=false），缓存请求直通数据库');
      return;
    }
    if (!this.config.redis.url) {
      this.logger.warn('REDIS_ENABLED=true 但 REDIS_URL 为空，缓存直通数据库');
      return;
    }
    this.connect();
  }

  private connect() {
    try {
      this.client = new Redis(this.config.redis.url, {
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
        retryStrategy: (times) => Math.min(times * 500, 3000),
      });
      this.client.on('connect', () => this.logger.log(`Redis 已连接: ${this.config.redis.url}`));
      this.client.on('error', (e) => this.logger.warn(`Redis 连接异常: ${e.message}`));
    } catch (e) {
      this.logger.warn(`Redis 初始化失败，缓存直通数据库: ${(e as Error).message}`);
      this.client = null;
    }
  }

  private fk(key: string) {
    return this.prefix + key;
  }

  async getJSON<T = any>(key: string): Promise<T | null> {
    if (!this.client) return null;
    try {
      const raw = await this.client.get(this.fk(key));
      return raw == null ? null : (JSON.parse(raw) as T);
    } catch (e) {
      this.logger.warn(`缓存读取失败 [${key}]: ${(e as Error).message}`);
      return null;
    }
  }

  async setJSON(key: string, value: any, ttlSec: number): Promise<void> {
    if (!this.client) return;
    if (value === undefined || value === null) return;
    try {
      await this.client.set(this.fk(key), JSON.stringify(value), 'EX', ttlSec);
    } catch (e) {
      this.logger.warn(`缓存写入失败 [${key}]: ${(e as Error).message}`);
    }
  }

  async del(key: string): Promise<void> {
    if (!this.client) return;
    try {
      await this.client.del(this.fk(key));
    } catch (e) {
      this.logger.warn(`缓存删除失败 [${key}]: ${(e as Error).message}`);
    }
  }

  async delByPrefix(prefix: string): Promise<number> {
    if (!this.client) return 0;
    try {
      const pattern = this.fk(prefix) + '*';
      const keys: string[] = [];
      let cursor = '0';
      do {
        const res = await this.client.scan(cursor, 'MATCH', pattern, 'COUNT', 200);
        cursor = res[0];
        for (const k of res[1]) keys.push(k);
      } while (cursor !== '0');
      if (keys.length) await this.client.del(...keys);
      return keys.length;
    } catch (e) {
      this.logger.warn(`缓存前缀删除失败 [${prefix}]: ${(e as Error).message}`);
      return 0;
    }
  }

  getStatus() {
    return {
      enabled: this.config.redis.enabled,
      connected: !!this.client && this.client.status === 'ready',
      url: this.config.redis.url || '',
      prefix: this.prefix,
    };
  }

  get ttl() {
    return this.config.cacheTtl;
  }

  private stripPrefix(fullKey: string): string {
    return fullKey.startsWith(this.prefix) ? fullKey.slice(this.prefix.length) : fullKey;
  }

  private fkOf(key: string): string {
    return key.startsWith(this.prefix) ? key : this.prefix + key;
  }

  async getOverview() {
    const empty = { totalKeys: 0, memoryHuman: '', namespaces: [] as Array<{ name: string; count: number }> };
    if (!this.client) return empty;
    try {
      let memoryHuman = '';
      try {
        const info = await this.client.info('memory');
        const m = /used_memory_human:([^\r\n]+)/.exec(info);
        if (m) memoryHuman = m[1];
      } catch { /* ignore */ }
      const counts = new Map<string, number>();
      let cursor = '0';
      do {
        const res = await this.client.scan(cursor, 'MATCH', this.prefix + '*', 'COUNT', 500);
        cursor = res[0];
        for (const k of res[1]) {
          const logical = this.stripPrefix(k);
          const ns = logical.split(':')[0] || '(root)';
          counts.set(ns, (counts.get(ns) || 0) + 1);
        }
      } while (cursor !== '0');
      const namespaces = [...counts.entries()]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count);
      const totalKeys = namespaces.reduce((s, n) => s + n.count, 0);
      return { totalKeys, memoryHuman, namespaces };
    } catch (e) {
      this.logger.warn(`缓存概览读取失败: ${(e as Error).message}`);
      return empty;
    }
  }

  async listKeys(filter = '', cursor = '0', count = 100) {
    const result = { keys: [] as Array<{ key: string; ttl: number; size: number }>, cursor: '0', hasMore: false };
    if (!this.client) return result;
    try {
      const c = Math.min(Math.max(count, 1), 500);
      const pattern = this.prefix + filter + '*';
      const [nextCursor, matched] = await this.client.scan(cursor, 'MATCH', pattern, 'COUNT', c);
      result.cursor = nextCursor;
      result.hasMore = nextCursor !== '0';
      if (!matched.length) return result;
      const pipe = this.client.pipeline();
      for (const k of matched) { pipe.ttl(k); pipe.strlen(k); }
      const replies = await pipe.exec();
      if (!replies) return result;
      for (let i = 0; i < matched.length; i++) {
        const ttlReply = replies[i * 2];
        const sizeReply = replies[i * 2 + 1];
        const ttl = ttlReply && !ttlReply[0] ? Number(ttlReply[1]) : -2;
        const size = sizeReply && !sizeReply[0] ? Number(sizeReply[1]) : 0;
        result.keys.push({ key: this.stripPrefix(matched[i]), ttl, size });
      }
      return result;
    } catch (e) {
      this.logger.warn(`缓存 key 列举失败: ${(e as Error).message}`);
      return result;
    }
  }

  async previewKey(key: string) {
    const MAX = 8192;
    const base = { key, found: false, value: '', ttl: -2, size: 0, truncated: false };
    if (!this.client) return base;
    try {
      const fk = this.fkOf(key);
      const [raw, ttl, size] = await Promise.all([
        this.client.get(fk).catch(() => null),
        this.client.ttl(fk).catch(() => -2),
        this.client.strlen(fk).catch(() => 0),
      ]);
      if (raw == null) return { ...base, ttl: Number(ttl), size: Number(size) };
      const truncated = raw.length > MAX;
      return { ...base, found: true, value: truncated ? raw.slice(0, MAX) : raw, ttl: Number(ttl), size: Number(size), truncated };
    } catch (e) {
      this.logger.warn(`缓存预览失败 [${key}]: ${(e as Error).message}`);
      return base;
    }
  }

  async adminDeleteKey(key: string): Promise<boolean> {
    if (!this.client) return false;
    try {
      const n = await this.client.del(this.fkOf(key));
      return n > 0;
    } catch (e) {
      this.logger.warn(`缓存删除失败 [${key}]: ${(e as Error).message}`);
      return false;
    }
  }

  async adminDeleteNamespace(ns: string): Promise<number> {
    const safe = ns.endsWith(':') ? ns : `${ns}:`;
    return this.delByPrefix(safe);
  }

  async adminFlushAll(): Promise<number> {
    return this.delByPrefix('');
  }

  async getOrSet<T>(key: string, ttlSec: number, fetcher: () => Promise<T>): Promise<T> {
    const cached = await this.getJSON<T>(key);
    if (cached !== null) return cached;
    const data = await fetcher();
    await this.setJSON(key, data, ttlSec);
    return data;
  }

  static hash(obj: unknown): string {
    return createHash('md5').update(JSON.stringify(obj)).digest('hex');
  }

  async onModuleDestroy() {
    if (this.client) {
      try { await this.client.quit(); } catch { /* ignore */ }
    }
  }
}