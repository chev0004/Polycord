import postgres from 'postgres';
import { WORKERS } from './servers';

const template = new URL(process.env.TEST_DATABASE_URL as string);
const name = template.pathname.slice(1);
const maintenance = new URL(template);
maintenance.pathname = '/postgres';
const sql = postgres(maintenance.href, { max: 1, onnotice: () => {} });

for (let index = 0; index < WORKERS; index++) {
  await sql.unsafe(`drop database if exists "${name}_${index}" with (force)`);
  await sql.unsafe(`create database "${name}_${index}" template "${name}"`);
}
await sql.end();
