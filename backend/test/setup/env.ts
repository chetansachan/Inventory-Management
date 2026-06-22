import { existsSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TEST_DB_URL_FILE = path.join(os.tmpdir(), 'inventory-api-test-database-url');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET ??= 'test-secret-at-least-32-characters-long';
process.env.LOG_LEVEL ??= 'silent';
process.env.ARGON2_MEMORY_COST ??= '8192';
process.env.ARGON2_TIME_COST ??= '1';
process.env.RATE_LIMIT_MAX ??= '100000';
process.env.DB_POOL_MAX ??= '20';

if (!process.env.DATABASE_URL?.includes('inventory_test') && existsSync(TEST_DB_URL_FILE)) {
  process.env.DATABASE_URL = readFileSync(TEST_DB_URL_FILE, 'utf8').trim();
}
