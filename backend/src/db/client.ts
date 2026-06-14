import { setTimeout as sleep } from 'node:timers/promises';
import { CamelCasePlugin, Kysely, PostgresDialect, type Transaction } from 'kysely';
import pg from 'pg';
import { env } from '../config/env.js';
import type { DB } from './types.js';

const { Pool } = pg;

const RETRYABLE_PG_CODES = new Set(['40001', '40P01']);

export function createDb(
  connectionString: string = env.DATABASE_URL,
  max: number = env.DB_POOL_MAX,
): Kysely<DB> {
  return new Kysely<DB>({
    dialect: new PostgresDialect({
      pool: new Pool({ connectionString, max }),
    }),
    plugins: [new CamelCasePlugin({ maintainNestedObjectKeys: true })],
  });
}

export function isRetryableTransactionError(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code;
  return typeof code === 'string' && RETRYABLE_PG_CODES.has(code);
}

/**
 * Unit of work. Re-runs the whole callback on serialization failures and
 * deadlocks, which is safe precisely because nothing was committed.
 */
export async function runInTransaction<T>(
  db: Kysely<DB>,
  fn: (trx: Transaction<DB>) => Promise<T>,
  maxAttempts = 3,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await db.transaction().setIsolationLevel('read committed').execute(fn);
    } catch (error) {
      if (attempt >= maxAttempts || !isRetryableTransactionError(error)) throw error;
      await sleep(10 * attempt + Math.floor(Math.random() * 25));
    }
  }
}
