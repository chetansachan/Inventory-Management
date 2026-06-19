import type { FastifyInstance } from 'fastify';
import { NotFoundError } from '../../shared/errors.js';
import { writeAudit } from '../../shared/audit.js';
import type { RequestContext } from '../../plugins/request-context.js';
import {
  findSupplierById,
  insertSupplier,
  listSuppliers,
  toSupplierResponse,
  updateSupplier,
} from './suppliers.repository.js';
import type {
  CreateSupplierBody,
  ListSuppliersQuery,
  UpdateSupplierBody,
} from './suppliers.schemas.js';

export async function createSupplier(
  app: FastifyInstance,
  ctx: RequestContext,
  input: CreateSupplierBody,
) {
  return app.withTransaction(async (trx) => {
    const row = await insertSupplier(trx, {
      name: input.name,
      email: input.email ?? null,
      phone: input.phone ?? null,
      address: input.address ?? null,
      notes: input.notes ?? null,
    });
    const response = toSupplierResponse(row);
    await writeAudit(trx, ctx, {
      action: 'supplier.create',
      entityType: 'supplier',
      entityId: row.id,
      after: response,
    });
    return response;
  });
}

export async function getSuppliers(app: FastifyInstance, filters: ListSuppliersQuery) {
  const limit = filters.limit ?? 50;
  const offset = filters.offset ?? 0;
  const { items, total } = await listSuppliers(app.db, {
    limit,
    offset,
    ...(filters.active === undefined ? {} : { active: filters.active }),
    ...(filters.q === undefined ? {} : { q: filters.q }),
  });
  return { items: items.map(toSupplierResponse), total, limit, offset };
}

export async function getSupplier(app: FastifyInstance, id: string) {
  const row = await findSupplierById(app.db, id);
  if (!row) throw new NotFoundError('Supplier', id);
  return toSupplierResponse(row);
}

export async function patchSupplier(
  app: FastifyInstance,
  ctx: RequestContext,
  id: string,
  input: UpdateSupplierBody,
) {
  return app.withTransaction(async (trx) => {
    const before = await findSupplierById(trx, id);
    if (!before) throw new NotFoundError('Supplier', id);

    const row = await updateSupplier(trx, id, {
      ...(input.name === undefined ? {} : { name: input.name }),
      ...(input.email === undefined ? {} : { email: input.email }),
      ...(input.phone === undefined ? {} : { phone: input.phone }),
      ...(input.address === undefined ? {} : { address: input.address }),
      ...(input.notes === undefined ? {} : { notes: input.notes }),
      ...(input.active === undefined ? {} : { active: input.active }),
    });
    if (!row) throw new NotFoundError('Supplier', id);

    const after = toSupplierResponse(row);
    await writeAudit(trx, ctx, {
      action: 'supplier.update',
      entityType: 'supplier',
      entityId: id,
      before: toSupplierResponse(before),
      after,
    });
    return after;
  });
}

export async function deactivateSupplier(
  app: FastifyInstance,
  ctx: RequestContext,
  id: string,
) {
  return patchSupplier(app, ctx, id, { active: false });
}
