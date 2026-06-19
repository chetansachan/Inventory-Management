import type { FastifyInstance } from 'fastify';
import { NotFoundError } from '../../shared/errors.js';
import { writeAudit } from '../../shared/audit.js';
import type { RequestContext } from '../../plugins/request-context.js';
import {
  findWarehouseById,
  insertWarehouse,
  listWarehouses,
  toWarehouseResponse,
  updateWarehouse,
} from './warehouses.repository.js';
import type {
  CreateWarehouseBody,
  ListWarehousesQuery,
  UpdateWarehouseBody,
} from './warehouses.schemas.js';

export async function createWarehouse(
  app: FastifyInstance,
  ctx: RequestContext,
  input: CreateWarehouseBody,
) {
  return app.withTransaction(async (trx) => {
    const row = await insertWarehouse(trx, input);
    const response = toWarehouseResponse(row);
    await writeAudit(trx, ctx, {
      action: 'warehouse.create',
      entityType: 'warehouse',
      entityId: row.id,
      after: response,
    });
    return response;
  });
}

export async function getWarehouses(app: FastifyInstance, filters: ListWarehousesQuery) {
  const limit = filters.limit ?? 50;
  const offset = filters.offset ?? 0;
  const { items, total } = await listWarehouses(app.db, {
    limit,
    offset,
    ...(filters.active === undefined ? {} : { active: filters.active }),
    ...(filters.q === undefined ? {} : { q: filters.q }),
  });
  return { items: items.map(toWarehouseResponse), total, limit, offset };
}

export async function getWarehouse(app: FastifyInstance, id: string) {
  const row = await findWarehouseById(app.db, id);
  if (!row) throw new NotFoundError('Warehouse', id);
  return toWarehouseResponse(row);
}

export async function patchWarehouse(
  app: FastifyInstance,
  ctx: RequestContext,
  id: string,
  input: UpdateWarehouseBody,
) {
  return app.withTransaction(async (trx) => {
    const before = await findWarehouseById(trx, id);
    if (!before) throw new NotFoundError('Warehouse', id);

    const row = await updateWarehouse(trx, id, {
      ...(input.code === undefined ? {} : { code: input.code }),
      ...(input.name === undefined ? {} : { name: input.name }),
      ...(input.address === undefined ? {} : { address: input.address }),
      ...(input.active === undefined ? {} : { active: input.active }),
    });
    if (!row) throw new NotFoundError('Warehouse', id);

    const after = toWarehouseResponse(row);
    await writeAudit(trx, ctx, {
      action: 'warehouse.update',
      entityType: 'warehouse',
      entityId: id,
      before: toWarehouseResponse(before),
      after,
    });
    return after;
  });
}

/** Warehouses are never deleted: movements reference them forever. */
export async function deactivateWarehouse(
  app: FastifyInstance,
  ctx: RequestContext,
  id: string,
) {
  return patchWarehouse(app, ctx, id, { active: false });
}
