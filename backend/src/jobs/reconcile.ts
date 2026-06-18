import { sql, type Kysely } from 'kysely';
import type { DB } from '../db/types.js';

export interface LedgerDrift {
  variantId: string;
  warehouseId: string;
  levelQuantity: number;
  ledgerQuantity: number;
}

/**
 * Compares the cached projection against SUM(quantity_delta). Any row returned
 * means the cache and the ledger disagree and someone should look.
 */
export async function reconcileLedger(db: Kysely<DB>): Promise<LedgerDrift[]> {
  const result = await sql<{
    variantId: string;
    warehouseId: string;
    levelQuantity: number | null;
    ledgerQuantity: number | null;
  }>`
    select coalesce(sl.variant_id, t.variant_id) as "variantId",
           coalesce(sl.warehouse_id, t.warehouse_id) as "warehouseId",
           sl.quantity as "levelQuantity",
           t.quantity as "ledgerQuantity"
      from stock_levels sl
      full outer join stock_ledger_totals t
        on t.variant_id = sl.variant_id
       and t.warehouse_id = sl.warehouse_id
     where coalesce(sl.quantity, 0) <> coalesce(t.quantity, 0)
     order by 1, 2
  `.execute(db);

  return result.rows.map((row) => ({
    variantId: row.variantId,
    warehouseId: row.warehouseId,
    levelQuantity: row.levelQuantity ?? 0,
    ledgerQuantity: row.ledgerQuantity ?? 0,
  }));
}
