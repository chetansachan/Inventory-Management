import { createHash } from 'node:crypto';
import type { JsonObject } from '../db/types.js';
import { IdempotencyConflictError } from './errors.js';
import type { DbOrTrx } from './pagination.js';

export function hashRequest(payload: unknown): string {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

export interface IdempotentResult<T> {
  statusCode: 200 | 201;
  body: T;
  replayed: boolean;
}

/**
 * Reserves the key, runs the work and stores the response, all inside the
 * caller's transaction. A concurrent duplicate blocks on the unique index
 * until the first attempt commits, then replays the stored response.
 */
export async function withIdempotency<T>(
  trx: DbOrTrx,
  params: { key?: string | undefined; actorId: string | null; request: unknown },
  run: () => Promise<{ statusCode: 200 | 201; body: T }>,
): Promise<IdempotentResult<T>> {
  if (!params.key) {
    const result = await run();
    return { ...result, replayed: false };
  }

  const actorId = params.actorId;
  if (!actorId) {
    // Anonymous callers have no key scope; just run the work.
    const result = await run();
    return { ...result, replayed: false };
  }

  const requestHash = hashRequest(params.request);
  const inserted = await trx
    .insertInto('idempotencyKeys')
    .values({ actorId, key: params.key, requestHash })
    .onConflict((oc) => oc.columns(['actorId', 'key']).doNothing())
    .returning('key')
    .executeTakeFirst();

  if (!inserted) {
    const existing = await trx
      .selectFrom('idempotencyKeys')
      .selectAll()
      .where('actorId', '=', actorId)
      .where('key', '=', params.key)
      .executeTakeFirst();

    if (!existing) {
      throw new IdempotencyConflictError(
        'IDEMPOTENCY_IN_PROGRESS',
        'The original request is still being processed',
      );
    }
    if (existing.requestHash !== requestHash) {
      throw new IdempotencyConflictError(
        'IDEMPOTENCY_KEY_REUSED',
        'This Idempotency-Key was already used with a different payload',
      );
    }
    if (existing.statusCode === null || existing.response === null) {
      throw new IdempotencyConflictError(
        'IDEMPOTENCY_IN_PROGRESS',
        'The original request is still being processed',
      );
    }

    return {
      statusCode: existing.statusCode === 201 ? 201 : 200,
      body: existing.response as unknown as T,
      replayed: true,
    };
  }

  const result = await run();

  await trx
    .updateTable('idempotencyKeys')
    .set({ statusCode: result.statusCode, response: result.body as unknown as JsonObject })
    .where('actorId', '=', actorId)
    .where('key', '=', params.key)
    .execute();

  return { ...result, replayed: false };
}
