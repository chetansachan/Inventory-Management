import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  accessTokenFor,
  auth,
  buildTestApp,
  createSupplier,
  createUser,
  createVariant,
  createWarehouse,
  ledgerSum,
  levelOf,
  resetDb,
} from '../helpers/app.js';

describe('purchase orders', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDb(app);
  });

  async function setup() {
    const manager = await createUser(app, 'manager');
    const staff = await createUser(app, 'staff');
    const warehouse = await createWarehouse(app, { code: 'WH-PO' });
    const supplier = await createSupplier(app);
    const { variant } = await createVariant(app);

    return {
      managerToken: accessTokenFor(app, manager),
      staffToken: accessTokenFor(app, staff),
      warehouseId: warehouse.id,
      supplierId: supplier.id,
      variantId: variant.id,
    };
  }

  type Ctx = Awaited<ReturnType<typeof setup>>;

  const createOrder = (ctx: Ctx, quantity = 10) =>
    app.inject({
      method: 'POST',
      url: '/api/v1/purchase-orders',
      headers: auth(ctx.managerToken),
      payload: {
        supplierId: ctx.supplierId,
        warehouseId: ctx.warehouseId,
        notes: 'monthly restock',
        lines: [{ variantId: ctx.variantId, quantity, unitCostCents: 250 }],
      },
    });

  const submit = (ctx: Ctx, id: string, version: number) =>
    app.inject({
      method: 'POST',
      url: `/api/v1/purchase-orders/${id}/submit`,
      headers: auth(ctx.managerToken),
      payload: { version },
    });

  const receive = (ctx: Ctx, id: string, lineId: string, quantity: number) =>
    app.inject({
      method: 'POST',
      url: `/api/v1/purchase-orders/${id}/receive`,
      headers: auth(ctx.managerToken),
      payload: { lines: [{ lineId, quantity }] },
    });

  it('runs draft -> submitted -> partially_received -> received', async () => {
    const ctx = await setup();

    const created = await createOrder(ctx);
    expect(created.statusCode).toBe(201);
    const order = created.json();
    expect(order.status).toBe('draft');
    expect(order.version).toBe(1);
    expect(order.lines).toHaveLength(1);

    const submitted = await submit(ctx, order.id, order.version);
    expect(submitted.statusCode).toBe(200);
    expect(submitted.json().status).toBe('submitted');

    const lineId = order.lines[0].id as string;

    const partial = await receive(ctx, order.id, lineId, 4);
    expect(partial.statusCode).toBe(200);
    expect(partial.json().status).toBe('partially_received');
    expect(partial.json().lines[0].quantityReceived).toBe(4);
    expect(await levelOf(app, ctx.variantId, ctx.warehouseId)).toBe(4);

    const done = await receive(ctx, order.id, lineId, 6);
    expect(done.statusCode).toBe(200);
    expect(done.json().status).toBe('received');
    expect(await levelOf(app, ctx.variantId, ctx.warehouseId)).toBe(10);
    expect(await ledgerSum(app, ctx.variantId, ctx.warehouseId)).toBe(10);

    const movements = await app.db
      .selectFrom('stockMovements')
      .selectAll()
      .where('referenceType', '=', 'purchase_order')
      .where('referenceId', '=', order.id)
      .execute();
    expect(movements).toHaveLength(2);
    expect(movements.every((movement) => movement.type === 'RECEIPT')).toBe(true);
  });

  it('rejects over-receipt', async () => {
    const ctx = await setup();
    const created = await createOrder(ctx, 5);
    const order = created.json();
    await submit(ctx, order.id, order.version);

    const res = await receive(ctx, order.id, order.lines[0].id, 6);
    expect(res.statusCode).toBe(409);
    expect(res.json().code).toBe('OVER_RECEIPT');
    expect(await levelOf(app, ctx.variantId, ctx.warehouseId)).toBeUndefined();
  });

  it('uses optimistic locking for edits', async () => {
    const ctx = await setup();
    const created = await createOrder(ctx);
    const order = created.json();

    const first = await app.inject({
      method: 'PATCH',
      url: `/api/v1/purchase-orders/${order.id}`,
      headers: auth(ctx.managerToken),
      payload: { version: order.version, notes: 'updated once' },
    });
    expect(first.statusCode).toBe(200);
    expect(first.json().version).toBe(order.version + 1);

    const stale = await app.inject({
      method: 'PATCH',
      url: `/api/v1/purchase-orders/${order.id}`,
      headers: auth(ctx.managerToken),
      payload: { version: order.version, notes: 'stale write' },
    });
    expect(stale.statusCode).toBe(409);
    expect(stale.json().code).toBe('VERSION_CONFLICT');
  });

  it('refuses to receive a cancelled order', async () => {
    const ctx = await setup();
    const created = await createOrder(ctx);
    const order = created.json();
    const submitted = await submit(ctx, order.id, order.version);

    const cancelled = await app.inject({
      method: 'POST',
      url: `/api/v1/purchase-orders/${order.id}/cancel`,
      headers: auth(ctx.managerToken),
      payload: { version: submitted.json().version },
    });
    expect(cancelled.statusCode).toBe(200);
    expect(cancelled.json().status).toBe('cancelled');

    const res = await receive(ctx, order.id, order.lines[0].id, 1);
    expect(res.statusCode).toBe(409);
    expect(res.json().code).toBe('PO_NOT_RECEIVABLE');
  });

  it('forbids staff from creating purchase orders', async () => {
    const ctx = await setup();

    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/purchase-orders',
      headers: auth(ctx.staffToken),
      payload: {
        supplierId: ctx.supplierId,
        warehouseId: ctx.warehouseId,
        lines: [{ variantId: ctx.variantId, quantity: 1, unitCostCents: 100 }],
      },
    });

    expect(res.statusCode).toBe(403);
  });

  it('is idempotent when the same receipt is retried', async () => {
    const ctx = await setup();
    const created = await createOrder(ctx, 8);
    const order = created.json();
    await submit(ctx, order.id, order.version);
    const lineId = order.lines[0].id as string;

    const headers = { ...auth(ctx.managerToken), 'idempotency-key': 'po-receive-once' };
    const first = await app.inject({
      method: 'POST',
      url: `/api/v1/purchase-orders/${order.id}/receive`,
      headers,
      payload: { lines: [{ lineId, quantity: 3 }] },
    });
    const second = await app.inject({
      method: 'POST',
      url: `/api/v1/purchase-orders/${order.id}/receive`,
      headers,
      payload: { lines: [{ lineId, quantity: 3 }] },
    });

    expect(first.statusCode).toBe(200);
    expect(second.statusCode).toBe(200);
    expect(second.json().lines[0].quantityReceived).toBe(3);
    expect(await levelOf(app, ctx.variantId, ctx.warehouseId)).toBe(3);
  });
});
