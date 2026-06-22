import { writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { runMigrations } from '../../src/db/runner.js';

export const TEST_DB_URL_FILE = path.join(os.tmpdir(), 'inventory-api-test-database-url');

let container: StartedPostgreSqlContainer | undefined;

function applyTestEnv(databaseUrl: string): void {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = databaseUrl;
  process.env.JWT_SECRET = 'test-secret-at-least-32-characters-long';
  process.env.LOG_LEVEL = 'silent';
  process.env.ARGON2_MEMORY_COST = '8192';
  process.env.ARGON2_TIME_COST = '1';
  process.env.RATE_LIMIT_MAX = '100000';
  process.env.DB_POOL_MAX = '20';
}

export async function setup(): Promise<void> {
  container = await new PostgreSqlContainer('postgres:16-alpine')
    .withDatabase('inventory_test')
    .withUsername('inventory')
    .withPassword('inventory')
    .start();

  const databaseUrl = container.getConnectionUri();
  applyTestEnv(databaseUrl);
  writeFileSync(TEST_DB_URL_FILE, databaseUrl, 'utf8');

  await runMigrations(databaseUrl);
}

export async function teardown(): Promise<void> {
  await container?.stop();
}
