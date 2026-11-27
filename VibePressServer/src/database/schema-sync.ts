import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { join } from 'path';

config({ path: join(process.cwd(), `.env.${process.env.NODE_ENV || 'development'}`) });

async function main() {
  const ds = new DataSource({
    type: 'postgres',
    host: process.env.DATABASE_HOST || 'localhost',
    port: Number(process.env.DATABASE_PORT || 5432),
    username: process.env.DATABASE_USER || 'dev',
    password: process.env.DATABASE_PASSWORD || '',
    database: process.env.DATABASE_NAME || 'vibepress_dev',
    entities: [join(__dirname, '/../entities/*.entity{.ts,.js}')],
    synchronize: true,
    logging: ['schema'],
  });

  await ds.initialize();
  // eslint-disable-next-line no-console
  console.log('Schema synchronized successfully.');
  await ds.destroy();
}

main().catch((e) => {
  console.error('Schema sync failed:', e);
  process.exit(1);
});