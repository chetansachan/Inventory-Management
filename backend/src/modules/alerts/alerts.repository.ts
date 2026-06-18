import { sql } from 'kysely';
import type { AlertStatus } from '../../db/types.js';
import type { DbOrTrx } from '../../shared/pagination.js';
import { toIso, toIsoOrNull } from '../../shared/serialization.js';
import type { AlertResponse } from './alerts.schemas.js';

interface AlertJoinRow {
  id: string;
  variantId: string;
  sku: string;
  warehouseId: string;
  warehouseCode: string;
  quantityAtTrigger: number;
  threshold: number;
  status: AlertStatus;
  createdAt: Date;
  acknowledgedBy: string | null;
  acknowledgedAt: Date | null;
  resolvedAt: Date | null;
}

const toAlertResponse = (row: AlertJoinRow): AlertResponse => ({
  id: row.id,
  variantId: row.variantId,
  sku: row.sku,
  warehouseId: row.warehouseId,
  warehouseCode: row.warehouseCode,
  quantityAtTrigger: row.quantityAtTrigger,
  threshold: row.threshold,
  status: row.status,
  createdAt: toIso(row.createdAt),
  acknowledgedBy: row.acknowledgedBy,
  acknowledgedAt: toIsoOrNull(row.acknowledgedAt),
  resolvedAt: toIsoOrNull(row.resolvedAt),
});

export async function listAlerts(
  db: DbOrTrx,
  filters: {
    limit: number;
    offset: number;
    status?: AlertStatus;
    variantId?: string;
    warehouseId?: string;
  },
) {
  let base = db
    .selectFrom('lowStockAlerts as a')
    .innerJoin('productVariants as pv', 'pv.id', 'a.variantId')
    .innerJoin('warehouses as w', 'w.id', 'a.warehouseId');

  if (filters.status) base = base.where('a.status', '=', filters.status);
  if (filters.variantId) base = base.where('a.variantId', '=', filters.variantId);
  if (filters.warehouseId) base = base.where('a.warehouseId', '=', filters.warehouseId);

  const [items, countRow] = await Promise.all([
    base
      .select([
        'a.id as id',
        'a.variantId as variantId',
        'pv.sku as sku',
        'a.warehouseId as warehouseId',
        'w.code as warehouseCode',
        'a.quantityAtTrigger as quantityAtTrigger',
        'a.threshold as threshold',
        'a.status as status',
        'a.createdAt as createdAt',
        'a.acknowledgedBy as acknowledgedBy',
        'a.acknowledgedAt as acknowledgedAt',
        'a.resolvedAt as resolvedAt',
      ])
      .orderBy('a.createdAt', 'desc')
      .limit(filters.limit)
      .offset(filters.offset)
      .execute(),
    base.select(({ fn }) => fn.countAll<string>().as('count')).executeTakeFirst(),
  ]);

  return {
    items: items.map(toAlertResponse),
    total: Number(countRow?.count ?? 0),
  };
}

export const findAlertById = (db: DbOrTrx, id: string) =>
  db.selectFrom('lowStockAlerts').selectAll().where('id', '=', id).executeTakeFirst();

export async function findAlertResponseById(
  db: DbOrTrx,
  id: string,
): Promise<AlertResponse | undefined> {
  const row = await db
    .selectFrom('lowStockAlerts as a')
    .innerJoin('productVariants as pv', 'pv.id', 'a.variantId')
    .innerJoin('warehouses as w', 'w.id', 'a.warehouseId')
    .select([
      'a.id as id',
      'a.variantId as variantId',
      'pv.sku as sku',
      'a.warehouseId as warehouseId',
      'w.code as warehouseCode',
      'a.quantityAtTrigger as quantityAtTrigger',
      'a.threshold as threshold',
      'a.status as status',
      'a.createdAt as createdAt',
      'a.acknowledgedBy as acknowledgedBy',
      'a.acknowledgedAt as acknowledgedAt',
      'a.resolvedAt as resolvedAt',
    ])
    .where('a.id', '=', id)
    .executeTakeFirst();

  return row ? toAlertResponse(row) : undefined;
}

export function acknowledgeAlertRow(db: DbOrTrx, id: string, actorId: string) {
  return db
    .updateTable('lowStockAlerts')
    .set({
      status: 'acknowledged',
      acknowledgedBy: actorId,
      acknowledgedAt: sql<Date>`now()`,
    })
    .where('id', '=', id)
    .where('status', '=', 'open')
    .returningAll()
    .executeTakeFirst();
}
