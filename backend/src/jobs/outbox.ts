import type { Kysely } from 'kysely';
import { env } from '../config/env.js';
import { runInTransaction } from '../db/client.js';
import type { DB, JsonObject } from '../db/types.js';

type JobLogger = Pick<Console, 'info' | 'error'>;

async function deliver(topic: string, payload: JsonObject, logger: JobLogger): Promise<void> {
  if (topic === 'low_stock.alert' && env.LOW_STOCK_WEBHOOK_URL) {
    const response = await fetch(env.LOW_STOCK_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ topic, payload }),
    });
    if (!response.ok) throw new Error(`webhook responded with ${response.status}`);
    return;
  }

  logger.info({ topic, payload }, 'outbox message delivered (logged)');
}

/**
 * Transactional-outbox dispatcher. Rows are claimed with FOR UPDATE SKIP LOCKED
 * so multiple workers can run side by side without double-delivering.
 */
export async function dispatchOutbox(
  db: Kysely<DB>,
  logger: JobLogger = console,
  batchSize = 10,
): Promise<number> {
  return runInTransaction(db, async (trx) => {
    const messages = await trx
      .selectFrom('outboxMessages')
      .selectAll()
      .where('status', '=', 'pending')
      .where('availableAt', '<=', new Date())
      .orderBy('availableAt', 'asc')
      .limit(batchSize)
      .forUpdate()
      .skipLocked()
      .execute();

    for (const message of messages) {
      const attempts = message.attempts + 1;
      try {
        await deliver(message.topic, message.payload, logger);
        await trx
          .updateTable('outboxMessages')
          .set({ status: 'sent', sentAt: new Date(), attempts, error: null })
          .where('id', '=', message.id)
          .execute();
      } catch (error) {
        const exhausted = attempts >= 5;
        await trx
          .updateTable('outboxMessages')
          .set({
            status: exhausted ? 'failed' : 'pending',
            attempts,
            error: error instanceof Error ? error.message : String(error),
            availableAt: new Date(Date.now() + attempts * 30_000),
          })
          .where('id', '=', message.id)
          .execute();
        logger.error({ err: error, messageId: message.id }, 'outbox delivery failed');
      }
    }

    return messages.length;
  });
}
