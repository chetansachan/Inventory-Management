import { sql, type Kysely, type Transaction } from 'kysely';
import type { DB } from '../db/types.js';
import { ValidationError } from './errors.js';

export interface Cursor {
  createdAt: string;
  id: string;
}

export function encodeCursor(cursor: Cursor): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

export function decodeCursor(raw: string): Cursor {
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Partial<Cursor>;
    if (
      typeof parsed.createdAt !== 'string' ||
      typeof parsed.id !== 'string' ||
      Number.isNaN(Date.parse(parsed.createdAt))
    ) {
      throw new Error('malformed cursor');
    }
    return { createdAt: parsed.createdAt, id: parsed.id };
  } catch {
    throw new ValidationError('Invalid pagination cursor', { after: raw });
  }
}

export function cursorOf(row: { createdAt: Date | string; id: string }): string {
  return encodeCursor({
    createdAt: new Date(row.createdAt).toISOString(),
    id: row.id,
  });
}

/**
 * Keyset predicate for a DESC ordering on (created_at, id).
 * Uses raw SQL so the column names are independent of the CamelCase plugin.
 */
export function beforeCursor(cursor: Cursor) {
  return sql<boolean>`(created_at, id) < (${cursor.createdAt}::timestamptz, ${cursor.id}::uuid)`;
}

export function nextCursorOf<T extends { createdAt: Date | string; id: string }>(
  rows: T[],
  limit: number,
): string | null {
  if (rows.length <= limit) return null;
  rows.pop();
  const last = rows.at(-1);
  return last ? cursorOf(last) : null;
}

export type Trx = Transaction<DB>;
export type DbOrTrx = Kysely<DB> | Trx;
