import 'reflect-metadata';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { DataSource } from 'typeorm';

dotenv.config({ path: path.resolve(process.cwd(), `.env.${process.env.NODE_ENV || 'development'}`) });

const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.DATABASE_HOST || 'localhost',
  port: Number(process.env.DATABASE_PORT || 5432),
  username: process.env.DATABASE_USER || 'dev',
  password: process.env.DATABASE_PASSWORD || '',
  database: process.env.DATABASE_NAME || 'vibepress_dev',
  entities: [path.join(__dirname, '../entities/**/*.entity{.ts,.js}')],
  synchronize: false,
  logging: false,
});

const DRY_RUN = process.argv.includes('--dry-run');

// 历史数据写入时数据库会话时区为 Asia/Shanghai，列里存的是上海墙上时间。
// 转类型时显式指定会话时区为 Asia/Shanghai，可让旧值保持原有显示不变（不修正、也不偏移），
// 仅把列类型改为 timestamptz，使后续新写入的数据以绝对时刻存储，不再依赖 Node 时区。
const LEGACY_TZ = process.env.LEGACY_TZ || 'Asia/Shanghai';

async function run() {
  await dataSource.initialize();
  console.log(`数据库连接成功：${process.env.DATABASE_USER}@${process.env.DATABASE_HOST}:${process.env.DATABASE_PORT}/${process.env.DATABASE_NAME}`);

  const qr = dataSource.createQueryRunner();
  await qr.connect();

  try {
    const rows = await qr.query(`
      SELECT table_schema, table_name, column_name
      FROM information_schema.columns
      WHERE data_type = 'timestamp without time zone'
        AND table_schema NOT IN ('pg_catalog', 'information_schema')
      ORDER BY table_schema, table_name, column_name
    `);

    if (!rows.length) {
      console.log('没有需要迁移的 timestamp without time zone 列，已全部是 timestamptz。');
      await qr.release();
      await dataSource.destroy();
      process.exit(0);
    }

    console.log(`\n发现 ${rows.length} 个 timestamp without time zone 列待迁移为 timestamptz：`);
    for (const r of rows) {
      console.log(`  - ${r.table_schema}.${r.table_name}.${r.column_name}`);
    }

    if (DRY_RUN) {
      console.log('\n[dry-run] 未执行任何 DDL，退出。');
      await qr.release();
      await dataSource.destroy();
      process.exit(0);
    }

    await qr.query('BEGIN');
    // 仅在当前事务内生效，不影响数据库全局配置
    await qr.query(`SET LOCAL TIME ZONE '${LEGACY_TZ}'`);

    let done = 0;
    for (const r of rows) {
      const sql = `ALTER TABLE "${r.table_schema}"."${r.table_name}" ALTER COLUMN "${r.column_name}" TYPE timestamptz`;
      console.log(`执行: ${sql}`);
      await qr.query(sql);
      done++;
    }

    await qr.query('COMMIT');
    console.log(`\n迁移完成 ✅  共转换 ${done} 个列。`);
    console.log(`历史数据显示保持不变（会话时区按 ${LEGACY_TZ} 解释旧值），新写入数据将以绝对时刻存储。`);
  } catch (e) {
    try { await qr.query('ROLLBACK'); } catch (_) { /* ignore */ }
    console.error('迁移失败，已回滚：', (e as Error).message);
    await qr.release();
    await dataSource.destroy();
    process.exit(1);
  }

  await qr.release();
  await dataSource.destroy();
  process.exit(0);
}

run().catch((e) => { console.error('迁移脚本异常:', e); process.exit(1); });