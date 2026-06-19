import type { DbOrTrx } from '../../shared/pagination.js';
import { toIso, toIsoOrNull } from '../../shared/serialization.js';
import type { PurchaseOrderStatus } from '../../db/types.js';
import type {
  PurchaseOrderLineInput,
  PurchaseOrderResponse,
} from './purchase-orders.schemas.js';

export interface PurchaseOrderRow {
  id: string;
  supplierId: string;
  supplierName: string;
  warehouseId: string;
  warehouseCode: string;
  status: PurchaseOrderStatus;
  expectedAt: Date | null;
  notes: string | null;
  version: number;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PurchaseOrderLineRow {
  id: string;
  purchaseOrderId: string;
  variantId: string;
  sku: string;
  quantityOrdered: number;
  quantityReceived: number;
  unitCostCents: number;
}

const orderBase = (db: DbOrTrx) =>
  db
    .selectFrom('purchaseOrders as po')
    .innerJoin('suppliers as s', 's.id', 'po.supplierId')
    .innerJoin('warehouses as w', 'w.id', 'po.warehouseId');

const orderColumns = [
  'po.id as id',
  'po.supplierId as supplierId',
  's.name as supplierName',
  'po.warehouseId as warehouseId',
  'w.code as warehouseCode',
  'po.status as status',
  'po.expectedAt as expectedAt',
  'po.notes as notes',
  'po.version as version',
  'po.createdBy as createdBy',
  'po.createdAt as createdAt',
  'po.updatedAt as updatedAt',
] as const;

export function toPurchaseOrderResponse(
  row: PurchaseOrderRow,
  lines: PurchaseOrderLineRow[],
): PurchaseOrderResponse {
  return {
    id: row.id,
    supplierId: row.supplierId,
    supplierName: row.supplierName,
    warehouseId: row.warehouseId,
    warehouseCode: row.warehouseCode,
    status: row.status,
    expectedAt: toIsoOrNull(row.expectedAt),
    notes: row.notes,
    version: row.version,
    createdBy: row.createdBy,
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
    lines: lines.map((line) => ({
      id: line.id,
      purchaseOrderId: line.purchaseOrderId,
      variantId: line.variantId,
      sku: line.sku,
      quantityOrdered: line.quantityOrdered,
      quantityReceived: line.quantityReceived,
      unitCostCents: line.unitCostCents,
    })),
  };
}

export function findOrder(db: DbOrTrx, id: string) {
  return orderBase(db).select(orderColumns).where('po.id', '=', id).executeTakeFirst();
}

export function lockOrder(db: DbOrTrx, id: string) {
  return db.selectFrom('purchaseOrders').selectAll().where('id', '=', id).forUpdate().executeTakeFirst();
}

export async function listOrders(
  db: DbOrTrx,
  filters: {
    limit: number;
    offset: number;
    status?: PurchaseOrderStatus;
    supplierId?: string;
    warehouseId?: string;
  },
) {
  let base = orderBase(db);
  if (filters.status) base = base.where('po.status', '=', filters.status);
  if (filters.supplierId) base = base.where('po.supplierId', '=', filters.supplierId);
  if (filters.warehouseId) base = base.where('po.warehouseId', '=', filters.warehouseId);

  const [items, countRow] = await Promise.all([
    base
      .select(orderColumns)
      .orderBy('po.createdAt', 'desc')
      .limit(filters.limit)
      .offset(filters.offset)
      .execute(),
    base.select(({ fn }) => fn.countAll<string>().as('count')).executeTakeFirst(),
  ]);

  return { items, total: Number(countRow?.count ?? 0) };
}

export async function listLines(db: DbOrTrx, purchaseOrderIds: string[]) {
  if (purchaseOrderIds.length === 0) return [];
  return db
    .selectFrom('purchaseOrderLines as l')
    .innerJoin('productVariants as pv', 'pv.id', 'l.variantId')
    .select([
      'l.id as id',
      'l.purchaseOrderId as purchaseOrderId',
      'l.variantId as variantId',
      'pv.sku as sku',
      'l.quantityOrdered as quantityOrdered',
      'l.quantityReceived as quantityReceived',
      'l.unitCostCents as unitCostCents',
    ])
    .where('l.purchaseOrderId', 'in', purchaseOrderIds)
    .orderBy('pv.sku', 'asc')
    .execute();
}

export function insertOrder(
  db: DbOrTrx,
  values: {
    supplierId: string;
    warehouseId: string;
    expectedAt: Date | null;
    notes: string | null;
    createdBy: string | null;
  },
) {
  return db.insertInto('purchaseOrders').values(values).returning('id').executeTakeFirstOrThrow();
}

export function insertLines(
  db: DbOrTrx,
  purchaseOrderId: string,
  lines: PurchaseOrderLineInput[],
) {
  return db
    .insertInto('purchaseOrderLines')
    .values(
      lines.map((line) => ({
        purchaseOrderId,
        variantId: line.variantId,
        quantityOrdered: line.quantity,
        unitCostCents: line.unitCostCents,
      })),
    )
    .execute();
}

export function deleteLines(db: DbOrTrx, purchaseOrderId: string) {
  return db.deleteFrom('purchaseOrderLines').where('purchaseOrderId', '=', purchaseOrderId).execute();
}

export function updateDraftOrder(
  db: DbOrTrx,
  id: string,
  expectedVersion: number,
  patch: { expectedAt?: Date | null; notes?: string | null },
) {
  return db
    .updateTable('purchaseOrders')
    .set((eb) => ({
      ...patch,
      version: eb('version', '+', 1),
    }))
    .where('id', '=', id)
    .where('version', '=', expectedVersion)
    .where('status', '=', 'draft')
    .returningAll()
    .executeTakeFirst();
}

export function transitionOrder(
  db: DbOrTrx,
  id: string,
  expectedVersion: number,
  from: PurchaseOrderStatus[],
  to: PurchaseOrderStatus,
) {
  return db
    .updateTable('purchaseOrders')
    .set((eb) => ({ status: to, version: eb('version', '+', 1) }))
    .where('id', '=', id)
    .where('version', '=', expectedVersion)
    .where('status', 'in', from)
    .returningAll()
    .executeTakeFirst();
}

export function lockReceivableOrder(db: DbOrTrx, id: string) {
  return db
    .selectFrom('purchaseOrders')
    .selectAll()
    .where('id', '=', id)
    .where('status', 'in', ['submitted', 'partially_received'])
    .forUpdate()
    .executeTakeFirst();
}

/**
 * The CHECK constraint is the backstop; this guarded UPDATE is the friendly
 * error. Over-receipt matches zero rows and becomes a 409.
 */
export function incrementReceived(db: DbOrTrx, purchaseOrderId: string, lineId: string, quantity: number) {
  return db
    .updateTable('purchaseOrderLines')
    .set((eb) => ({
      quantityReceived: eb('quantityReceived', '+', quantity),
    }))
    .where('id', '=', lineId)
    .where('purchaseOrderId', '=', purchaseOrderId)
    .where((eb) => eb('quantityReceived', '<=', eb('quantityOrdered', '-', quantity)))
    .returningAll()
    .executeTakeFirst();
}

export function findLine(db: DbOrTrx, purchaseOrderId: string, lineId: string) {
  return db
    .selectFrom('purchaseOrderLines')
    .selectAll()
    .where('id', '=', lineId)
    .where('purchaseOrderId', '=', purchaseOrderId)
    .executeTakeFirst();
}

export function findLinesForVariants(db: DbOrTrx, purchaseOrderId: string) {
  return db
    .selectFrom('purchaseOrderLines as l')
    .innerJoin('productVariants as pv', 'pv.id', 'l.variantId')
    .select([
      'l.id as id',
      'l.variantId as variantId',
      'pv.reorderLevel as reorderLevel',
      'l.quantityOrdered as quantityOrdered',
      'l.quantityReceived as quantityReceived',
    ])
    .where('l.purchaseOrderId', '=', purchaseOrderId)
    .execute();
}

export function setOrderStatus(
  db: DbOrTrx,
  id: string,
  status: PurchaseOrderStatus,
) {
  return db
    .updateTable('purchaseOrders')
    .set((eb) => ({ status, version: eb('version', '+', 1) }))
    .where('id', '=', id)
    .returningAll()
    .executeTakeFirst();
}
