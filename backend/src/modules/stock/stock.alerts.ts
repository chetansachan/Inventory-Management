import { sql } from 'kysely';
import type { JsonObject } from '../../db/types.js';
import type { DbOrTrx } from '../../shared/pagination.js';
import { insertOutboxMessage } from './stock.repository.js';

/**
 * Keeps the low-stock projection in step with the level that was just written.
 * Called inside the movement transaction, so the alert and the movement that
 * caused it can never disagree. The INSERT ... ON CONFLICT plus the partial
 * unique index makes concurrent low-stock events collapse into one alert.
 */
export async function syncLowStockAlert(
  db: DbOrTrx,
  params: {
    variantId: string;
    warehouseId: string;
    quantity: number;
    threshold: number;
  },
): Promise<void> {
  if (params.quantity < params.threshold) {
    const inserted = await db
      .insertInto('lowStockAlerts')
      .values({
        variantId: params.variantId,
        warehouseId: params.warehouseId,
        quantityAtTrigger: params.quantity,
        threshold: params.threshold,
      })
      .onConflict((oc) =>
        oc.columns(['variantId', 'warehouseId']).where('status', '=', 'open').doNothing(),
      )
      .returning('id')
      .executeTakeFirst();

    if (inserted) {
      const payload: JsonObject = {
        alertId: inserted.id,
        variantId: params.variantId,
        warehouseId: params.warehouseId,
        quantity: params.quantity,
        threshold: params.threshold,
      };
      await insertOutboxMessage(db, 'low_stock.alert', payload);
    }
    return;
  }

  await db
    .updateTable('lowStockAlerts')
    .set({ status: 'resolved', resolvedAt: sql<Date>`now()` })
    .where('variantId', '=', params.variantId)
    .where('warehouseId', '=', params.warehouseId)
    .where('status', 'in', ['open', 'acknowledged'])
    .execute();
}
