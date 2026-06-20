import type { FastifyInstance } from 'fastify';
import {
  ConflictError,
  NotFoundError,
  OptimisticLockError,
  ValidationError,
} from '../../shared/errors.js';
import { writeAudit } from '../../shared/audit.js';
import { withIdempotency, type IdempotentResult } from '../../shared/idempotency.js';
import type { DbOrTrx } from '../../shared/pagination.js';
import type { RequestContext } from '../../plugins/request-context.js';
import { findActiveWarehouseById } from '../warehouses/warehouses.repository.js';
import { findActiveSupplierById } from '../suppliers/suppliers.repository.js';
import { addToLevel, insertMovement } from '../stock/stock.repository.js';
import { syncLowStockAlert } from '../stock/stock.alerts.js';
import {
  deleteLines,
  findLine,
  findLinesForVariants,
  findOrder,
  incrementReceived,
  insertLines,
  insertOrder,
  listLines,
  listOrders,
  lockReceivableOrder,
  setOrderStatus,
  toPurchaseOrderResponse,
  transitionOrder,
  updateDraftOrder,
} from './purchase-orders.repository.js';
import { computePurchaseOrderStatus } from './status.js';
import type {
  CreatePurchaseOrderBody,
  ListPurchaseOrdersQuery,
  PurchaseOrderResponse,
  ReceivePurchaseOrderBody,
  UpdatePurchaseOrderBody,
} from './purchase-orders.schemas.js';

async function loadOrder(db: DbOrTrx, id: string): Promise<PurchaseOrderResponse> {
  const order = await findOrder(db, id);
  if (!order) throw new NotFoundError('Purchase order', id);
  const lines = await listLines(db, [id]);
  return toPurchaseOrderResponse(order, lines);
}

async function assertVariantsExist(db: DbOrTrx, variantIds: string[]): Promise<void> {
  const unique = [...new Set(variantIds)];
  if (unique.length !== variantIds.length) {
    throw new ValidationError('Purchase order lines must reference distinct variants');
  }
  const found = await db
    .selectFrom('productVariants')
    .select('id')
    .where('id', 'in', unique)
    .execute();
  if (found.length !== unique.length) {
    const foundIds = new Set(found.map((row) => row.id));
    const missing = unique.filter((id) => !foundIds.has(id));
    throw new NotFoundError('Variant', missing.join(','));
  }
}

export async function createPurchaseOrder(
  app: FastifyInstance,
  ctx: RequestContext,
  input: CreatePurchaseOrderBody,
) {
  return app.withTransaction(async (trx) => {
    const supplier = await findActiveSupplierById(trx, input.supplierId);
    if (!supplier) throw new NotFoundError('Supplier', input.supplierId);
    const warehouse = await findActiveWarehouseById(trx, input.warehouseId);
    if (!warehouse) throw new NotFoundError('Warehouse', input.warehouseId);
    await assertVariantsExist(
      trx,
      input.lines.map((line) => line.variantId),
    );

    const order = await insertOrder(trx, {
      supplierId: input.supplierId,
      warehouseId: input.warehouseId,
      expectedAt: input.expectedAt ? new Date(input.expectedAt) : null,
      notes: input.notes ?? null,
      createdBy: ctx.actorId,
    });
    await insertLines(trx, order.id, input.lines);

    const body = await loadOrder(trx, order.id);
    await writeAudit(trx, ctx, {
      action: 'purchase_order.create',
      entityType: 'purchase_order',
      entityId: order.id,
      after: body,
    });
    return body;
  });
}

export async function getPurchaseOrders(app: FastifyInstance, query: ListPurchaseOrdersQuery) {
  const limit = query.limit ?? 50;
  const offset = query.offset ?? 0;
  const { items, total } = await listOrders(app.db, {
    limit,
    offset,
    ...(query.status === undefined ? {} : { status: query.status }),
    ...(query.supplierId === undefined ? {} : { supplierId: query.supplierId }),
    ...(query.warehouseId === undefined ? {} : { warehouseId: query.warehouseId }),
  });

  const allLines = await listLines(
    app.db,
    items.map((item) => item.id),
  );
  const linesByOrder = new Map<string, typeof allLines>();
  for (const line of allLines) {
    const list = linesByOrder.get(line.purchaseOrderId) ?? [];
    list.push(line);
    linesByOrder.set(line.purchaseOrderId, list);
  }

  return {
    items: items.map((item) =>
      toPurchaseOrderResponse(item, linesByOrder.get(item.id) ?? []),
    ),
    total,
    limit,
    offset,
  };
}

export async function getPurchaseOrder(app: FastifyInstance, id: string) {
  return loadOrder(app.db, id);
}

export async function updatePurchaseOrder(
  app: FastifyInstance,
  ctx: RequestContext,
  id: string,
  input: UpdatePurchaseOrderBody,
) {
  return app.withTransaction(async (trx) => {
    const existing = await findOrder(trx, id);
    if (!existing) throw new NotFoundError('Purchase order', id);
    if (existing.status !== 'draft') {
      throw new ConflictError('PO_NOT_EDITABLE', `Purchase order is ${existing.status}`);
    }

    if (input.lines) {
      await assertVariantsExist(
        trx,
        input.lines.map((line) => line.variantId),
      );
    }

    const updated = await updateDraftOrder(trx, id, input.version, {
      ...(input.expectedAt === undefined
        ? {}
        : { expectedAt: input.expectedAt ? new Date(input.expectedAt) : null }),
      ...(input.notes === undefined ? {} : { notes: input.notes }),
    });
    if (!updated) throw new OptimisticLockError('Purchase order', id);

    if (input.lines) {
      await deleteLines(trx, id);
      await insertLines(trx, id, input.lines);
    }

    const body = await loadOrder(trx, id);
    await writeAudit(trx, ctx, {
      action: 'purchase_order.update',
      entityType: 'purchase_order',
      entityId: id,
      before: existing,
      after: body,
    });
    return body;
  });
}

export async function submitPurchaseOrder(
  app: FastifyInstance,
  ctx: RequestContext,
  id: string,
  version: number,
) {
  return app.withTransaction(async (trx) => {
    const existing = await findOrder(trx, id);
    if (!existing) throw new NotFoundError('Purchase order', id);
    if (existing.status !== 'draft') {
      throw new ConflictError('PO_NOT_SUBMITTABLE', `Purchase order is ${existing.status}`);
    }

    const updated = await transitionOrder(trx, id, version, ['draft'], 'submitted');
    if (!updated) throw new OptimisticLockError('Purchase order', id);

    const body = await loadOrder(trx, id);
    await writeAudit(trx, ctx, {
      action: 'purchase_order.submit',
      entityType: 'purchase_order',
      entityId: id,
      before: { status: existing.status },
      after: { status: body.status },
    });
    return body;
  });
}

export async function cancelPurchaseOrder(
  app: FastifyInstance,
  ctx: RequestContext,
  id: string,
  version: number,
) {
  return app.withTransaction(async (trx) => {
    const existing = await findOrder(trx, id);
    if (!existing) throw new NotFoundError('Purchase order', id);
    if (existing.status === 'received' || existing.status === 'cancelled') {
      throw new ConflictError('PO_NOT_CANCELLABLE', `Purchase order is ${existing.status}`);
    }

    const updated = await transitionOrder(
      trx,
      id,
      version,
      ['draft', 'submitted', 'partially_received'],
      'cancelled',
    );
    if (!updated) throw new OptimisticLockError('Purchase order', id);

    const body = await loadOrder(trx, id);
    await writeAudit(trx, ctx, {
      action: 'purchase_order.cancel',
      entityType: 'purchase_order',
      entityId: id,
      before: { status: existing.status },
      after: { status: body.status },
    });
    return body;
  });
}

export async function receivePurchaseOrder(
  app: FastifyInstance,
  ctx: RequestContext,
  id: string,
  input: ReceivePurchaseOrderBody,
  idempotencyKey?: string,
): Promise<IdempotentResult<PurchaseOrderResponse>> {
  return app.withTransaction(async (trx) =>
    withIdempotency(
      trx,
      {
        key: idempotencyKey,
        actorId: ctx.actorId,
        request: { operation: 'purchase_order.receive', id, ...input },
      },
      async () => {
        const order = await lockReceivableOrder(trx, id);
        if (!order) {
          const existing = await findOrder(trx, id);
          if (!existing) throw new NotFoundError('Purchase order', id);
          throw new ConflictError(
            'PO_NOT_RECEIVABLE',
            `Purchase order is ${existing.status}`,
          );
        }

        const lines = await findLinesForVariants(trx, id);
        const lineById = new Map(lines.map((line) => [line.id, line]));

        for (const received of input.lines) {
          const line = lineById.get(received.lineId);
          if (!line) throw new NotFoundError('Purchase order line', received.lineId);

          const incremented = await incrementReceived(trx, id, received.lineId, received.quantity);
          if (!incremented) {
            const fresh = await findLine(trx, id, received.lineId);
            throw new ConflictError('OVER_RECEIPT', 'Received quantity would exceed ordered', {
              lineId: received.lineId,
              quantityOrdered: fresh?.quantityOrdered,
              quantityReceived: fresh?.quantityReceived,
              requested: received.quantity,
            });
          }

          await insertMovement(trx, {
            variantId: line.variantId,
            warehouseId: order.warehouseId,
            quantityDelta: received.quantity,
            type: 'RECEIPT',
            referenceType: 'purchase_order',
            referenceId: id,
            reason: input.reason ?? null,
            idempotencyKey: idempotencyKey ? `${idempotencyKey}:${received.lineId}` : null,
            createdBy: ctx.actorId,
          });

          const level = await addToLevel(trx, {
            variantId: line.variantId,
            warehouseId: order.warehouseId,
            quantity: received.quantity,
          });

          await syncLowStockAlert(trx, {
            variantId: line.variantId,
            warehouseId: order.warehouseId,
            quantity: level.quantity,
            threshold: line.reorderLevel,
          });
        }

        const refreshed = await findLinesForVariants(trx, id);
        const status = computePurchaseOrderStatus(refreshed);

        await setOrderStatus(trx, id, status);

        const body = await loadOrder(trx, id);
        await writeAudit(trx, ctx, {
          action: 'purchase_order.receive',
          entityType: 'purchase_order',
          entityId: id,
          after: { status, received: input.lines },
        });

        return { statusCode: 200, body };
      },
    ),
  );
}
