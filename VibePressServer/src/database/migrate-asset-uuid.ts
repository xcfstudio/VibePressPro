import 'reflect-metadata';
import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';
import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';

dotenv.config({ path: path.resolve(process.cwd(), `.env.${process.env.NODE_ENV || 'development'}`) });

const uploadDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR || './uploads');
const API_PREFIX = (process.env.API_PREFIX || 'api');
const API_VERSION = (process.env.API_VERSION || 'v1');
const DEFAULT_SIZE = 'md';

function accessUrl(uuid: string, size?: string) {
  if (size && size !== DEFAULT_SIZE) return `/${API_PREFIX}/${API_VERSION}/getasset/${uuid}?size=${size}`;
  return `/${API_PREFIX}/${API_VERSION}/getasset/${uuid}`;
}

const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.DATABASE_HOST || 'localhost',
  port: Number(process.env.DATABASE_PORT || 5432),
  username: process.env.DATABASE_USER || 'dev',
  password: process.env.DATABASE_PASSWORD || '',
  database: process.env.DATABASE_NAME || 'vibepress_dev',
  entities: [path.join(__dirname, '../entities/**/*.entity{.ts,.js}')],
  synchronize: true,
  logging: false,
});

interface MapEntry { uuid: string; size: string; newUrl: string; }

function extractFilename(url: string): string {
  const m = url.match(/\/uploads\/([^/?#]+)/);
  if (m) return m[1];
  const parts = url.split('/');
  return parts[parts.length - 1] || '';
}

async function migrateColumn(qr: any, table: string, col: string, map: Map<string, MapEntry>, jsonb = false) {
  const rows = jsonb
    ? await qr.query(`SELECT id, "${col}"::text AS val FROM "${table}"`)
    : await qr.query(`SELECT id, "${col}" AS val FROM "${table}"`);
  let changed = 0;
  for (const r of rows) {
    if (r.val == null) continue;
    const v = String(r.val);
    if (!v.includes('/uploads/')) continue;
    let nv = v;
    for (const [oldFile, info] of map) {
      nv = nv.split(`/uploads/${oldFile}`).join(info.newUrl);
    }
    if (nv !== v) {
      const sql = jsonb
        ? `UPDATE "${table}" SET "${col}" = $1::jsonb WHERE id = $2`
        : `UPDATE "${table}" SET "${col}" = $1 WHERE id = $2`;
      await qr.query(sql, [nv, r.id]);
      changed++;
    }
  }
  if (changed) console.log(`[${table}.${col}] 更新行数: ${changed}`);
  return changed;
}

async function run() {
  fs.mkdirSync(uploadDir, { recursive: true });
  await dataSource.initialize();
  console.log('数据库连接成功，开始迁移资源 UUID 与文件名...');

  const qr = dataSource.createQueryRunner();
  await qr.connect();

  // 1. 读取全部资源（含软删除），用 uuid 统一命名
  const assets: any[] = await qr.query('SELECT * FROM asset');
  const map = new Map<string, MapEntry>();
  let renamedFiles = 0;

  for (const a of assets) {
    let uuid: string | null = null;
    let storedName = a.storedName as string;
    const m = storedName.match(/^([0-9a-fA-F-]{36})\.(.+)$/);
    if (m) {
      uuid = m[1];
    } else {
      uuid = randomUUID();
      const ext = storedName.includes('.') ? storedName.split('.').pop() : 'bin';
      const newName = `${uuid}.${ext}`;
      const oldPath = path.join(uploadDir, storedName);
      const newPath = path.join(uploadDir, newName);
      if (fs.existsSync(oldPath)) {
        if (fs.existsSync(newPath)) fs.unlinkSync(newPath);
        fs.renameSync(oldPath, newPath);
        renamedFiles++;
      }
      storedName = newName;
      await qr.query('UPDATE asset SET "storedName"=$1, path=$2 WHERE id=$3',
        [newName, path.join(uploadDir, newName), a.id]);
    }

    map.set(storedName, { uuid, size: 'original', newUrl: accessUrl(uuid, 'original') });

    const oldThumbs = (a.thumbnails && typeof a.thumbnails === 'object') ? a.thumbnails : {};
    const newThumbs: Record<string, boolean> = {};
    for (const [size, url] of Object.entries(oldThumbs) as [string, any][]) {
      if (!url || typeof url !== 'string') continue;
      const filename = extractFilename(url);
      if (!filename || filename === storedName) continue;
      const oldPath = path.join(uploadDir, filename);
      const newName = `${uuid}_${size}.webp`;
      const newPath = path.join(uploadDir, newName);
      if (fs.existsSync(oldPath)) {
        if (fs.existsSync(newPath) && newPath !== oldPath) fs.unlinkSync(newPath);
        try {
          fs.renameSync(oldPath, newPath);
          renamedFiles++;
        } catch (e) {
          console.warn(`重命名失败 ${filename} -> ${newName}:`, (e as Error).message);
          continue;
        }
      }
      map.set(filename, { uuid, size, newUrl: accessUrl(uuid, size) });
      newThumbs[size] = true;
    }

    await qr.query('UPDATE asset SET uuid=$1, url=$2, thumbnails=$3 WHERE id=$4',
      [uuid, accessUrl(uuid), JSON.stringify(newThumbs), a.id]);
  }
  console.log(`资源处理完成：${assets.length} 条，磁盘重命名文件：${renamedFiles} 个，URL 映射条目：${map.size}`);

  // 2. 替换所有内容字段中的 /uploads/<旧文件名> -> /api/v1/getasset/<uuid>
  const textCols: Array<[string, string]> = [
    ['post', 'summary'], ['post', 'contentMd'], ['post', 'contentHtml'],
    ['page', 'contentMd'], ['page', 'contentHtml'],
    ['banner', 'imageUrl'], ['link', 'logo'],
    ['comment', 'content'], ['message', 'content'],
  ];
  const jsonbCols: Array<[string, string]> = [
    ['post', 'metaJson'], ['setting', 'value'],
  ];

  for (const [t, c] of textCols) {
    try { await migrateColumn(qr, t, c, map, false); } catch (e) { console.warn(`跳过 ${t}.${c}:`, (e as Error).message); }
  }
  for (const [t, c] of jsonbCols) {
    try { await migrateColumn(qr, t, c, map, true); } catch (e) { console.warn(`跳过 ${t}.${c}:`, (e as Error).message); }
  }

  await qr.release();
  await dataSource.destroy();
  console.log('\n迁移完成 ✅');
  process.exit(0);
}

run().catch((e) => { console.error('迁移失败:', e); process.exit(1); });