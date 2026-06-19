import type { FastifyInstance } from 'fastify';
import { NotFoundError, OptimisticLockError } from '../../shared/errors.js';
import { writeAudit } from '../../shared/audit.js';
import type { RequestContext } from '../../plugins/request-context.js';
import {
  findCategoryById,
  findProductById,
  insertProduct,
  listProducts,
  toProductResponse,
  updateProduct,
} from './products.repository.js';
import type {
  CreateProductBody,
  ListProductsQuery,
  UpdateProductBody,
} from './products.schemas.js';

export async function createProduct(
  app: FastifyInstance,
  ctx: RequestContext,
  input: CreateProductBody,
) {
  return app.withTransaction(async (trx) => {
    if (input.categoryId) {
      const category = await findCategoryById(trx, input.categoryId);
      if (!category) throw new NotFoundError('Category', input.categoryId);
    }

    const row = await insertProduct(trx, {
      name: input.name,
      description: input.description ?? null,
      categoryId: input.categoryId ?? null,
    });
    const response = toProductResponse(row);
    await writeAudit(trx, ctx, {
      action: 'product.create',
      entityType: 'product',
      entityId: row.id,
      after: response,
    });
    return response;
  });
}

export async function getProducts(app: FastifyInstance, query: ListProductsQuery) {
  const limit = query.limit ?? 50;
  const offset = query.offset ?? 0;
  const { items, total } = await listProducts(app.db, {
    limit,
    offset,
    ...(query.q === undefined ? {} : { q: query.q }),
    ...(query.categoryId === undefined ? {} : { categoryId: query.categoryId }),
    ...(query.active === undefined ? {} : { active: query.active }),
  });
  return { items: items.map(toProductResponse), total, limit, offset };
}

export async function getProduct(app: FastifyInstance, id: string) {
  const row = await findProductById(app.db, id);
  if (!row) throw new NotFoundError('Product', id);
  return toProductResponse(row);
}

export async function patchProduct(
  app: FastifyInstance,
  ctx: RequestContext,
  id: string,
  input: UpdateProductBody,
) {
  return app.withTransaction(async (trx) => {
    const before = await findProductById(trx, id);
    if (!before) throw new NotFoundError('Product', id);

    if (input.categoryId) {
      const category = await findCategoryById(trx, input.categoryId);
      if (!category) throw new NotFoundError('Category', input.categoryId);
    }

    const row = await updateProduct(trx, id, input.version, {
      ...(input.name === undefined ? {} : { name: input.name }),
      ...(input.description === undefined ? {} : { description: input.description }),
      ...(input.categoryId === undefined ? {} : { categoryId: input.categoryId }),
      ...(input.active === undefined ? {} : { active: input.active }),
    });
    if (!row) throw new OptimisticLockError('Product', id);

    const after = toProductResponse(row);
    await writeAudit(trx, ctx, {
      action: 'product.update',
      entityType: 'product',
      entityId: id,
      before: toProductResponse(before),
      after,
    });
    return after;
  });
}

/** Soft delete: ledger rows reference variants, so products are deactivated. */
export async function deactivateProduct(
  app: FastifyInstance,
  ctx: RequestContext,
  id: string,
  version: number,
) {
  return patchProduct(app, ctx, id, { version, active: false });
}
