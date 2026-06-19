import type { FastifyInstance } from 'fastify';
import { NotFoundError, ValidationError } from '../../shared/errors.js';
import { writeAudit } from '../../shared/audit.js';
import type { RequestContext } from '../../plugins/request-context.js';
import {
  findCategoryById,
  insertCategory,
  listCategories,
  toCategoryResponse,
  updateCategory,
} from './products.repository.js';
import type {
  CategoryListQuery,
  CreateCategoryBody,
  UpdateCategoryBody,
} from './products.schemas.js';
import type { DbOrTrx } from '../../shared/pagination.js';

async function assertParentExists(db: DbOrTrx, parentId: string): Promise<void> {
  const parent = await findCategoryById(db, parentId);
  if (!parent) throw new NotFoundError('Category', parentId);
}

async function assertNoCycle(db: DbOrTrx, categoryId: string, parentId: string): Promise<void> {
  let cursor: string | null = parentId;
  for (let depth = 0; cursor && depth < 100; depth++) {
    if (cursor === categoryId) {
      throw new ValidationError('A category cannot be its own ancestor', { parentId });
    }
    const parent = await findCategoryById(db, cursor);
    cursor = parent?.parentId ?? null;
  }
}

export async function createCategory(
  app: FastifyInstance,
  ctx: RequestContext,
  input: CreateCategoryBody,
) {
  return app.withTransaction(async (trx) => {
    if (input.parentId) await assertParentExists(trx, input.parentId);
    const row = await insertCategory(trx, {
      name: input.name,
      parentId: input.parentId ?? null,
    });
    const response = toCategoryResponse(row);
    await writeAudit(trx, ctx, {
      action: 'category.create',
      entityType: 'category',
      entityId: row.id,
      after: response,
    });
    return response;
  });
}

export async function getCategories(app: FastifyInstance, query: CategoryListQuery) {
  const limit = query.limit ?? 100;
  const offset = query.offset ?? 0;
  const { items, total } = await listCategories(app.db, limit, offset);
  return { items: items.map(toCategoryResponse), total, limit, offset };
}

export async function patchCategory(
  app: FastifyInstance,
  ctx: RequestContext,
  id: string,
  input: UpdateCategoryBody,
) {
  return app.withTransaction(async (trx) => {
    const before = await findCategoryById(trx, id);
    if (!before) throw new NotFoundError('Category', id);

    if (input.parentId) {
      await assertParentExists(trx, input.parentId);
      await assertNoCycle(trx, id, input.parentId);
    }

    const row = await updateCategory(trx, id, {
      ...(input.name === undefined ? {} : { name: input.name }),
      ...(input.parentId === undefined ? {} : { parentId: input.parentId }),
    });
    if (!row) throw new NotFoundError('Category', id);

    const after = toCategoryResponse(row);
    await writeAudit(trx, ctx, {
      action: 'category.update',
      entityType: 'category',
      entityId: id,
      before: toCategoryResponse(before),
      after,
    });
    return after;
  });
}
