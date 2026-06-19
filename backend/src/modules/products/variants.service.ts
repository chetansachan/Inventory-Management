import type { FastifyInstance } from 'fastify';
import type { JsonObject } from '../../db/types.js';
import { NotFoundError, OptimisticLockError } from '../../shared/errors.js';
import { writeAudit } from '../../shared/audit.js';
import type { RequestContext } from '../../plugins/request-context.js';
import {
  findProductById,
  findVariantById,
  insertVariant,
  listVariants,
  toVariantResponse,
  updateVariant,
} from './products.repository.js';
import type { CreateVariantBody, UpdateVariantBody } from './products.schemas.js';

export async function createVariant(
  app: FastifyInstance,
  ctx: RequestContext,
  productId: string,
  input: CreateVariantBody,
) {
  return app.withTransaction(async (trx) => {
    const product = await findProductById(trx, productId);
    if (!product) throw new NotFoundError('Product', productId);

    const row = await insertVariant(trx, {
      productId,
      sku: input.sku,
      attributes: (input.attributes ?? {}) as JsonObject,
      barcode: input.barcode ?? null,
      unitCostCents: input.unitCostCents ?? 0,
      reorderLevel: input.reorderLevel ?? 0,
    });
    const response = toVariantResponse(row);
    await writeAudit(trx, ctx, {
      action: 'variant.create',
      entityType: 'product_variant',
      entityId: row.id,
      after: response,
    });
    return response;
  });
}

export async function getVariants(
  app: FastifyInstance,
  productId: string,
  filters: { limit?: number; offset?: number; active?: boolean },
) {
  const product = await findProductById(app.db, productId);
  if (!product) throw new NotFoundError('Product', productId);

  const limit = filters.limit ?? 50;
  const offset = filters.offset ?? 0;
  const { items, total } = await listVariants(app.db, productId, {
    limit,
    offset,
    ...(filters.active === undefined ? {} : { active: filters.active }),
  });
  return { items: items.map(toVariantResponse), total, limit, offset };
}

export async function getVariant(app: FastifyInstance, id: string) {
  const row = await findVariantById(app.db, id);
  if (!row) throw new NotFoundError('Variant', id);
  return toVariantResponse(row);
}

export async function patchVariant(
  app: FastifyInstance,
  ctx: RequestContext,
  id: string,
  input: UpdateVariantBody,
) {
  return app.withTransaction(async (trx) => {
    const before = await findVariantById(trx, id);
    if (!before) throw new NotFoundError('Variant', id);

    const row = await updateVariant(trx, id, input.version, {
      ...(input.sku === undefined ? {} : { sku: input.sku }),
      ...(input.attributes === undefined ? {} : { attributes: input.attributes as JsonObject }),
      ...(input.barcode === undefined ? {} : { barcode: input.barcode }),
      ...(input.unitCostCents === undefined ? {} : { unitCostCents: input.unitCostCents }),
      ...(input.reorderLevel === undefined ? {} : { reorderLevel: input.reorderLevel }),
      ...(input.active === undefined ? {} : { active: input.active }),
    });
    if (!row) throw new OptimisticLockError('Variant', id);

    const after = toVariantResponse(row);
    await writeAudit(trx, ctx, {
      action: 'variant.update',
      entityType: 'product_variant',
      entityId: id,
      before: toVariantResponse(before),
      after,
    });
    return after;
  });
}
