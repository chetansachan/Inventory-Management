import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { ConflictError, InsufficientStockError, NotFoundError, ValidationError } from '../../shared/errors.js';
import { writeAudit } from '../../shared/audit.js';
import { withIdempotency, type IdempotentResult } from '../../shared/idempotency.js';
import type { DbOrTrx } from '../../shared/pagination.js';
import type { RequestContext } from '../../plugins/request-context.js';
import { findVariantById } from '../products/products.repository.js';
import { findActiveWarehouseById } from '../warehouses/warehouses.repository.js';
import { syncLowStockAlert } from './stock.alerts.js';
import {
  addToLevel,
  decrementIfEnough,
  findLevel,
  insertLevel,
  insertMovement,
  listLevels,
  listMovements,
  lockLevel,
  setLevelQuantity,
  toLevelResponse,
  toMovementResponse,
} from './stock.repository.js';
import type {
  AdjustBody,
  ListLevelsQuery,
  ListMovementsQuery,
  ReceiveBody,
  ShipBody,
  StockMutationResponse,
  TransferBody,
} from './stock.schemas.js';

async function requireVariant(db: DbOrTrx, variantId: string) {
  const variant = await findVariantById(db, variantId);
  if (!variant) throw new NotFoundError('Variant', variantId);
  if (!variant.active) throw new ValidationError('Variant is inactive', { variantId });
  return variant;
}

async function requireWarehouse(db: DbOrTrx, warehouseId: string) {
  const warehouse = await findActiveWarehouseById(db, warehouseId);
  if (!warehouse) throw new NotFoundError('Warehouse', warehouseId);
  return warehouse;
}

export async function receive(
  app: FastifyInstance,
  ctx: RequestContext,
  input: ReceiveBody,
  idempotencyKey?: string,
): Promise<IdempotentResult<StockMutationResponse>> {
  return app.withTransaction(async (trx) =>
    withIdempotency(
      trx,
      { key: idempotencyKey, actorId: ctx.actorId, request: { operation: 'receive', ...input } },
      async () => {
        const variant = await requireVariant(trx, input.variantId);
        await requireWarehouse(trx, input.warehouseId);

        const movement = await insertMovement(trx, {
          variantId: input.variantId,
          warehouseId: input.warehouseId,
          quantityDelta: input.quantity,
          type: 'RECEIPT',
          referenceType: input.referenceType ?? null,
          referenceId: input.referenceId ?? null,
          reason: input.reason ?? null,
          idempotencyKey: idempotencyKey ?? null,
          createdBy: ctx.actorId,
        });

        const level = await addToLevel(trx, {
          variantId: input.variantId,
          warehouseId: input.warehouseId,
          quantity: input.quantity,
        });

        await syncLowStockAlert(trx, {
          variantId: input.variantId,
          warehouseId: input.warehouseId,
          quantity: level.quantity,
          threshold: variant.reorderLevel,
        });

        const body: StockMutationResponse = {
          movement: toMovementResponse(movement),
          level: toLevelResponse(level),
        };

        await writeAudit(trx, ctx, {
          action: 'stock.receive',
          entityType: 'stock_movement',
          entityId: movement.id,
          after: { ...body, quantity: input.quantity, reason: input.reason ?? null },
        });

        return { statusCode: 201, body };
      },
    ),
  );
}

export async function ship(
  app: FastifyInstance,
  ctx: RequestContext,
  input: ShipBody,
  idempotencyKey?: string,
): Promise<IdempotentResult<StockMutationResponse>> {
  return app.withTransaction(async (trx) =>
    withIdempotency(
      trx,
      { key: idempotencyKey, actorId: ctx.actorId, request: { operation: 'ship', ...input } },
      async () => {
        const variant = await requireVariant(trx, input.variantId);
        await requireWarehouse(trx, input.warehouseId);

        const level = await decrementIfEnough(trx, {
          variantId: input.variantId,
          warehouseId: input.warehouseId,
          quantity: input.quantity,
        });

        if (!level) {
          const existing = await findLevel(trx, input.variantId, input.warehouseId);
          throw new InsufficientStockError(
            input.variantId,
            input.warehouseId,
            input.quantity,
            existing?.quantity ?? 0,
          );
        }

        const movement = await insertMovement(trx, {
          variantId: input.variantId,
          warehouseId: input.warehouseId,
          quantityDelta: -input.quantity,
          type: 'SHIPMENT',
          reason: input.reason ?? null,
          idempotencyKey: idempotencyKey ?? null,
          createdBy: ctx.actorId,
        });

        await syncLowStockAlert(trx, {
          variantId: input.variantId,
          warehouseId: input.warehouseId,
          quantity: level.quantity,
          threshold: variant.reorderLevel,
        });

        const body: StockMutationResponse = {
          movement: toMovementResponse(movement),
          level: toLevelResponse(level),
        };

        await writeAudit(trx, ctx, {
          action: 'stock.ship',
          entityType: 'stock_movement',
          entityId: movement.id,
          after: { ...body, quantity: input.quantity, reason: input.reason ?? null },
        });

        return { statusCode: 201, body };
      },
    ),
  );
}

export async function transfer(
  app: FastifyInstance,
  ctx: RequestContext,
  input: TransferBody,
  idempotencyKey?: string,
): Promise<IdempotentResult<StockMutationResponse>> {
  if (input.fromWarehouseId === input.toWarehouseId) {
    throw new ValidationError('Source and destination warehouses must differ');
  }

  return app.withTransaction(async (trx) =>
    withIdempotency(
      trx,
      { key: idempotencyKey, actorId: ctx.actorId, request: { operation: 'transfer', ...input } },
      async () => {
        const variant = await requireVariant(trx, input.variantId);
        await requireWarehouse(trx, input.fromWarehouseId);
        await requireWarehouse(trx, input.toWarehouseId);

        // Consistent lock order: always lock the lower warehouse id first, so
        // A->B and B->A transfers can never deadlock on each other.
        const [firstId, secondId] = [input.fromWarehouseId, input.toWarehouseId].sort() as [
          string,
          string,
        ];
        const first = await lockLevel(trx, input.variantId, firstId);
        const second = await lockLevel(trx, input.variantId, secondId);

        const source = firstId === input.fromWarehouseId ? first : second;
        if (!source || source.quantity < input.quantity) {
          throw new InsufficientStockError(
            input.variantId,
            input.fromWarehouseId,
            input.quantity,
            source?.quantity ?? 0,
          );
        }

        const transferId = randomUUID();

        const sourceLevel = await setLevelQuantity(trx, {
          variantId: input.variantId,
          warehouseId: input.fromWarehouseId,
          quantity: source.quantity - input.quantity,
        });

        const destinationLevel = await addToLevel(trx, {
          variantId: input.variantId,
          warehouseId: input.toWarehouseId,
          quantity: input.quantity,
        });

        const outMovement = await insertMovement(trx, {
          variantId: input.variantId,
          warehouseId: input.fromWarehouseId,
          quantityDelta: -input.quantity,
          type: 'TRANSFER_OUT',
          transferId,
          reason: input.reason ?? null,
          idempotencyKey: idempotencyKey ? `${idempotencyKey}:out` : null,
          createdBy: ctx.actorId,
        });

        await insertMovement(trx, {
          variantId: input.variantId,
          warehouseId: input.toWarehouseId,
          quantityDelta: input.quantity,
          type: 'TRANSFER_IN',
          transferId,
          reason: input.reason ?? null,
          idempotencyKey: idempotencyKey ? `${idempotencyKey}:in` : null,
          createdBy: ctx.actorId,
        });

        await syncLowStockAlert(trx, {
          variantId: input.variantId,
          warehouseId: input.fromWarehouseId,
          quantity: sourceLevel?.quantity ?? 0,
          threshold: variant.reorderLevel,
        });
        await syncLowStockAlert(trx, {
          variantId: input.variantId,
          warehouseId: input.toWarehouseId,
          quantity: destinationLevel.quantity,
          threshold: variant.reorderLevel,
        });

        const body: StockMutationResponse = {
          movement: toMovementResponse(outMovement),
          level: toLevelResponse(sourceLevel ?? destinationLevel),
        };

        await writeAudit(trx, ctx, {
          action: 'stock.transfer',
          entityType: 'stock_transfer',
          entityId: transferId,
          after: {
            transferId,
            variantId: input.variantId,
            fromWarehouseId: input.fromWarehouseId,
            toWarehouseId: input.toWarehouseId,
            quantity: input.quantity,
            reason: input.reason ?? null,
          },
        });

        return { statusCode: 201, body };
      },
    ),
  );
}

export async function adjust(
  app: FastifyInstance,
  ctx: RequestContext,
  input: AdjustBody,
  idempotencyKey?: string,
): Promise<IdempotentResult<StockMutationResponse>> {
  const hasCounted = input.countedQuantity !== undefined;
  const hasDelta = input.delta !== undefined;
  if (hasCounted === hasDelta) {
    throw new ValidationError('Provide exactly one of countedQuantity or delta');
  }

  return app.withTransaction(async (trx) =>
    withIdempotency(
      trx,
      { key: idempotencyKey, actorId: ctx.actorId, request: { operation: 'adjust', ...input } },
      async () => {
        const variant = await requireVariant(trx, input.variantId);
        await requireWarehouse(trx, input.warehouseId);

        const current = await lockLevel(trx, input.variantId, input.warehouseId);
        const currentQuantity = current?.quantity ?? 0;
        const target = hasCounted
          ? (input.countedQuantity as number)
          : currentQuantity + (input.delta as number);

        if (target < 0) {
          throw new InsufficientStockError(
            input.variantId,
            input.warehouseId,
            Math.abs(target),
            currentQuantity,
          );
        }

        const delta = target - currentQuantity;
        if (delta === 0) {
          throw new ConflictError(
            'ADJUSTMENT_NO_CHANGE',
            'Adjustment would not change the stock level',
            { quantity: currentQuantity },
          );
        }

        const level = current
          ? await setLevelQuantity(trx, {
              variantId: input.variantId,
              warehouseId: input.warehouseId,
              quantity: target,
            })
          : await insertLevel(trx, {
              variantId: input.variantId,
              warehouseId: input.warehouseId,
              quantity: target,
            });

        if (!level) throw new NotFoundError('Stock level', input.variantId);

        const movement = await insertMovement(trx, {
          variantId: input.variantId,
          warehouseId: input.warehouseId,
          quantityDelta: delta,
          type: 'ADJUSTMENT',
          reason: input.reason,
          idempotencyKey: idempotencyKey ?? null,
          createdBy: ctx.actorId,
        });

        await syncLowStockAlert(trx, {
          variantId: input.variantId,
          warehouseId: input.warehouseId,
          quantity: level.quantity,
          threshold: variant.reorderLevel,
        });

        const body: StockMutationResponse = {
          movement: toMovementResponse(movement),
          level: toLevelResponse(level),
        };

        await writeAudit(trx, ctx, {
          action: 'stock.adjust',
          entityType: 'stock_movement',
          entityId: movement.id,
          before: { quantity: currentQuantity },
          after: { ...body, reason: input.reason },
        });

        return { statusCode: 201, body };
      },
    ),
  );
}

export async function getLevels(app: FastifyInstance, query: ListLevelsQuery) {
  const limit = query.limit ?? 50;
  const offset = query.offset ?? 0;
  const { items, total } = await listLevels(app.db, {
    limit,
    offset,
    ...(query.variantId === undefined ? {} : { variantId: query.variantId }),
    ...(query.warehouseId === undefined ? {} : { warehouseId: query.warehouseId }),
  });
  return { items, total, limit, offset };
}

export async function getMovements(app: FastifyInstance, query: ListMovementsQuery) {
  const limit = query.limit ?? 50;
  return listMovements(app.db, {
    limit,
    ...(query.variantId === undefined ? {} : { variantId: query.variantId }),
    ...(query.warehouseId === undefined ? {} : { warehouseId: query.warehouseId }),
    ...(query.type === undefined ? {} : { type: query.type }),
    ...(query.from === undefined ? {} : { from: query.from }),
    ...(query.to === undefined ? {} : { to: query.to }),
    ...(query.after === undefined ? {} : { after: query.after }),
  });
}
