import { sql } from 'kysely';
import type { JsonObject, MovementType } from '../../db/types.js';
import { beforeCursor, decodeCursor, nextCursorOf, type DbOrTrx } from '../../shared/pagination.js';
import { toIso } from '../../shared/serialization.js';
import type {
  MovementResponse,
  StockLevelResponse,
  StockLevelRow,
} from './stock.schemas.js';

interface MovementRow {
  id: string;
  variantId: string;
  warehouseId: string;
  quantityDelta: number;
  type: MovementType;
  transferId: string | null;
  referenceType: string | null;
  referenceId: string | null;
  reason: string | null;
  createdBy: string | null;
  createdAt: Date;
}

interface LevelRow {
  variantId: string;
  warehouseId: string;
  quantity: number;
  updatedAt: Date;
}

export const toMovementResponse = (row: MovementRow): MovementResponse => ({
  id: row.id,
  variantId: row.variantId,
  warehouseId: row.warehouseId,
  quantityDelta: row.quantityDelta,
  type: row.type,
  transferId: row.transferId,
  referenceType: row.referenceType,
  referenceId: row.referenceId,
  reason: row.reason,
  createdBy: row.createdBy,
  createdAt: toIso(row.createdAt),
});

export const toLevelResponse = (row: LevelRow): StockLevelResponse => ({
  variantId: row.variantId,
  warehouseId: row.warehouseId,
  quantity: row.quantity,
  updatedAt: toIso(row.updatedAt),
});

export const findLevel = (db: DbOrTrx, variantId: string, warehouseId: string) =>
  db
    .selectFrom('stockLevels')
    .selectAll()
    .where('variantId', '=', variantId)
    .where('warehouseId', '=', warehouseId)
    .executeTakeFirst();

/** Pessimistic lock; used by transfers (ordered) and adjustments. */
export const lockLevel = (db: DbOrTrx, variantId: string, warehouseId: string) =>
  db
    .selectFrom('stockLevels')
    .selectAll()
    .where('variantId', '=', variantId)
    .where('warehouseId', '=', warehouseId)
    .forUpdate()
    .executeTakeFirst();

/** Create the level row if needed and add to it atomically. */
export function addToLevel(
  db: DbOrTrx,
  values: { variantId: string; warehouseId: string; quantity: number },
) {
  return db
    .insertInto('stockLevels')
    .values({
      variantId: values.variantId,
      warehouseId: values.warehouseId,
      quantity: values.quantity,
    })
    .onConflict((oc) =>
      oc.columns(['variantId', 'warehouseId']).doUpdateSet({
        quantity: sql<number>`stock_levels.quantity + ${values.quantity}`,
        updatedAt: sql<Date>`now()`,
      }),
    )
    .returningAll()
    .executeTakeFirstOrThrow();
}

/**
 * Atomic conditional decrement. The UPDATE itself takes the row lock, and the
 * quantity guard is re-evaluated after any competing transaction commits, so
 * two racing shipments can never both succeed.
 */
export function decrementIfEnough(
  db: DbOrTrx,
  values: { variantId: string; warehouseId: string; quantity: number },
) {
  return db
    .updateTable('stockLevels')
    .set((eb) => ({
      quantity: eb('quantity', '-', values.quantity),
      updatedAt: sql<Date>`now()`,
    }))
    .where('variantId', '=', values.variantId)
    .where('warehouseId', '=', values.warehouseId)
    .where('quantity', '>=', values.quantity)
    .returningAll()
    .executeTakeFirst();
}

export function setLevelQuantity(
  db: DbOrTrx,
  values: { variantId: string; warehouseId: string; quantity: number },
) {
  return db
    .updateTable('stockLevels')
    .set({ quantity: values.quantity, updatedAt: sql<Date>`now()` })
    .where('variantId', '=', values.variantId)
    .where('warehouseId', '=', values.warehouseId)
    .returningAll()
    .executeTakeFirst();
}

export function insertLevel(
  db: DbOrTrx,
  values: { variantId: string; warehouseId: string; quantity: number },
) {
  return db.insertInto('stockLevels').values(values).returningAll().executeTakeFirstOrThrow();
}

export interface InsertMovementValues {
  variantId: string;
  warehouseId: string;
  quantityDelta: number;
  type: MovementType;
  transferId?: string | null;
  referenceType?: string | null;
  referenceId?: string | null;
  reason?: string | null;
  idempotencyKey?: string | null;
  createdBy: string | null;
}

export function insertMovement(db: DbOrTrx, values: InsertMovementValues) {
  return db
    .insertInto('stockMovements')
    .values({
      variantId: values.variantId,
      warehouseId: values.warehouseId,
      quantityDelta: values.quantityDelta,
      type: values.type,
      transferId: values.transferId ?? null,
      referenceType: values.referenceType ?? null,
      referenceId: values.referenceId ?? null,
      reason: values.reason ?? null,
      idempotencyKey: values.idempotencyKey ?? null,
      createdBy: values.createdBy,
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function listLevels(
  db: DbOrTrx,
  filters: { limit: number; offset: number; variantId?: string; warehouseId?: string },
) {
  let base = db
    .selectFrom('stockLevels as sl')
    .innerJoin('productVariants as pv', 'pv.id', 'sl.variantId')
    .innerJoin('warehouses as w', 'w.id', 'sl.warehouseId');

  if (filters.variantId) base = base.where('sl.variantId', '=', filters.variantId);
  if (filters.warehouseId) base = base.where('sl.warehouseId', '=', filters.warehouseId);

  const [items, countRow] = await Promise.all([
    base
      .select([
        'sl.variantId as variantId',
        'pv.sku as sku',
        'sl.warehouseId as warehouseId',
        'w.code as warehouseCode',
        'sl.quantity as quantity',
        'pv.reorderLevel as reorderLevel',
        'sl.updatedAt as updatedAt',
      ])
      .orderBy('pv.sku', 'asc')
      .orderBy('w.code', 'asc')
      .limit(filters.limit)
      .offset(filters.offset)
      .execute(),
    base.select(({ fn }) => fn.countAll<string>().as('count')).executeTakeFirst(),
  ]);

  const rows: StockLevelRow[] = items.map((item) => ({
    variantId: item.variantId,
    sku: item.sku,
    warehouseId: item.warehouseId,
    warehouseCode: item.warehouseCode,
    quantity: item.quantity,
    reorderLevel: item.reorderLevel,
    updatedAt: toIso(item.updatedAt),
  }));

  return { items: rows, total: Number(countRow?.count ?? 0) };
}

export async function listMovements(
  db: DbOrTrx,
  filters: {
    limit: number;
    variantId?: string;
    warehouseId?: string;
    type?: MovementType;
    from?: string;
    to?: string;
    after?: string;
  },
) {
  let query = db.selectFrom('stockMovements').selectAll();
  if (filters.variantId) query = query.where('variantId', '=', filters.variantId);
  if (filters.warehouseId) query = query.where('warehouseId', '=', filters.warehouseId);
  if (filters.type) query = query.where('type', '=', filters.type);
  if (filters.from) query = query.where('createdAt', '>=', new Date(filters.from));
  if (filters.to) query = query.where('createdAt', '<=', new Date(filters.to));
  if (filters.after) {
    const cursor = decodeCursor(filters.after);
    query = query.where(beforeCursor(cursor));
  }

  const rows = await query
    .orderBy('createdAt', 'desc')
    .orderBy('id', 'desc')
    .limit(filters.limit + 1)
    .execute();

  const nextCursor = nextCursorOf(rows, filters.limit);

  return {
    items: rows.slice(0, filters.limit).map(toMovementResponse),
    nextCursor,
  };
}

export function insertOutboxMessage(db: DbOrTrx, topic: string, payload: JsonObject) {
  return db
    .insertInto('outboxMessages')
    .values({ topic, payload })
    .returning('id')
    .executeTakeFirstOrThrow();
}
