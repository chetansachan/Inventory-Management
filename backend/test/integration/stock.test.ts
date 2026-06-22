import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  accessTokenFor,
  auth,
  buildTestApp,
  createUser,
  createVariant,
  createWarehouse,
  ledgerSum,
  levelOf,
  movementRows,
  resetDb,
  type TestUser,
} from '../helpers/app.js';

interface StockContext {
  token: string;
  warehouse: { id: string; code: string };
  otherWarehouse: { id: string; code: string };
  variant: { id: string; sku: string; reorderLevel: number };
}

describe('stock ledger', () => {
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

  async function context(options: { reorderLevel?: number } = {}): Promise<StockContext> {
    const user: TestUser = await createUser(app, 'manager');
    const warehouse = await createWarehouse(app, { code: 'WH-A' });
    const otherWarehouse = await createWarehouse(app, { code: 'WH-B' });
    const { variant } = await createVariant(app, { reorderLevel: options.reorderLevel ?? 0 });

    return {
      token: accessTokenFor(app, user),
      warehouse,
      otherWarehouse,
      variant: { id: variant.id, sku: variant.sku, reorderLevel: variant.reorderLevel },
    };
  }

  const receive = (ctx: StockContext, quantity: number, headers = {}) =>
    app.inject({
      method: 'POST',
      url: '/api/v1/stock/receive',
      headers: { ...auth(ctx.token), ...headers },
      payload: { variantId: ctx.variant.id, warehouseId: ctx.warehouse.id, quantity },
    });

  const ship = (ctx: StockContext, quantity: number) =>
    app.inject({
      method: 'POST',
      url: '/api/v1/stock/ship',
      headers: auth(ctx.token),
      payload: { variantId: ctx.variant.id, warehouseId: ctx.warehouse.id, quantity },
    });

  it('receives stock and exposes the cached level', async () => {
    const ctx = await context();

    const res = await receive(ctx, 10);
    expect(res.statusCode).toBe(201);
    expect(res.json().level.quantity).toBe(10);
    expect(res.json().movement.quantityDelta).toBe(10);
    expect(res.json().movement.type).toBe('RECEIPT');

    const levels = await app.inject({
      method: 'GET',
      url: `/api/v1/stock?variantId=${ctx.variant.id}`,
      headers: auth(ctx.token),
    });
    expect(levels.statusCode).toBe(200);
    expect(levels.json().items).toHaveLength(1);
    expect(levels.json().items[0].quantity).toBe(10);
    expect(levels.json().items[0].sku).toBe(ctx.variant.sku);

    expect(await levelOf(app, ctx.variant.id, ctx.warehouse.id)).toBe(10);
    expect(await ledgerSum(app, ctx.variant.id, ctx.warehouse.id)).toBe(10);
  });

  it('ships stock and rejects shipping more than is on hand', async () => {
    const ctx = await context();
    await receive(ctx, 10);

    const partial = await ship(ctx, 4);
    expect(partial.statusCode).toBe(201);
    expect(partial.json().level.quantity).toBe(6);

    const denied = await ship(ctx, 10);
    expect(denied.statusCode).toBe(409);
    expect(denied.json().code).toBe('INSUFFICIENT_STOCK');
    expect(denied.json().details.available).toBe(6);

    expect(await levelOf(app, ctx.variant.id, ctx.warehouse.id)).toBe(6);
    const movements = await movementRows(app);
    expect(movements).toHaveLength(2);
    expect(movements.map((row) => row.quantityDelta).sort((a, b) => a - b)).toEqual([-4, 10]);
  });

  it('rejects shipping a variant that has never been stocked', async () => {
    const ctx = await context();

    const res = await ship(ctx, 1);
    expect(res.statusCode).toBe(409);
    expect(res.json().code).toBe('INSUFFICIENT_STOCK');
    expect(await levelOf(app, ctx.variant.id, ctx.warehouse.id)).toBeUndefined();
  });

  it('transfers stock as two paired ledger rows', async () => {
    const ctx = await context();
    await receive(ctx, 10);

    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/stock/transfer',
      headers: auth(ctx.token),
      payload: {
        variantId: ctx.variant.id,
        fromWarehouseId: ctx.warehouse.id,
        toWarehouseId: ctx.otherWarehouse.id,
        quantity: 4,
      },
    });

    expect(res.statusCode).toBe(201);
    expect(res.json().level.quantity).toBe(6);

    expect(await levelOf(app, ctx.variant.id, ctx.warehouse.id)).toBe(6);
    expect(await levelOf(app, ctx.variant.id, ctx.otherWarehouse.id)).toBe(4);

    const movements = await movementRows(app);
    expect(movements).toHaveLength(3);
    const transferRows = movements.filter((row) => row.type.startsWith('TRANSFER'));
    expect(transferRows).toHaveLength(2);
    expect(transferRows[0]?.transferId).toBe(transferRows[1]?.transferId);
    expect(transferRows.map((row) => row.quantityDelta).sort((a, b) => a - b)).toEqual([-4, 4]);

    const total = await ledgerSum(app, ctx.variant.id, ctx.warehouse.id);
    const destination = await ledgerSum(app, ctx.variant.id, ctx.otherWarehouse.id);
    expect(total + destination).toBe(10);
  });

  it('rejects a transfer between the same warehouse', async () => {
    const ctx = await context();
    await receive(ctx, 5);

    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/stock/transfer',
      headers: auth(ctx.token),
      payload: {
        variantId: ctx.variant.id,
        fromWarehouseId: ctx.warehouse.id,
        toWarehouseId: ctx.warehouse.id,
        quantity: 1,
      },
    });

    expect(res.statusCode).toBe(400);
  });

  it('adjusts to a counted quantity and records the delta', async () => {
    const ctx = await context();
    await receive(ctx, 10);

    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/stock/adjust',
      headers: auth(ctx.token),
      payload: {
        variantId: ctx.variant.id,
        warehouseId: ctx.warehouse.id,
        countedQuantity: 7,
        reason: 'damaged units written off',
      },
    });

    expect(res.statusCode).toBe(201);
    expect(res.json().level.quantity).toBe(7);
    expect(res.json().movement.quantityDelta).toBe(-3);
    expect(res.json().movement.type).toBe('ADJUSTMENT');

    expect(await ledgerSum(app, ctx.variant.id, ctx.warehouse.id)).toBe(7);
  });

  it('rejects adjustments without a reason or below zero', async () => {
    const ctx = await context();

    const noReason = await app.inject({
      method: 'POST',
      url: '/api/v1/stock/adjust',
      headers: auth(ctx.token),
      payload: {
        variantId: ctx.variant.id,
        warehouseId: ctx.warehouse.id,
        countedQuantity: 1,
      },
    });
    expect(noReason.statusCode).toBe(400);

    const negative = await app.inject({
      method: 'POST',
      url: '/api/v1/stock/adjust',
      headers: auth(ctx.token),
      payload: {
        variantId: ctx.variant.id,
        warehouseId: ctx.warehouse.id,
        delta: -1,
        reason: 'negative test',
      },
    });
    expect(negative.statusCode).toBe(409);
    expect(await levelOf(app, ctx.variant.id, ctx.warehouse.id)).toBeUndefined();
  });

  it('opens a low-stock alert and resolves it when stock recovers', async () => {
    const ctx = await context({ reorderLevel: 5 });

    await receive(ctx, 10);
    await ship(ctx, 6);

    const open = await app.inject({
      method: 'GET',
      url: '/api/v1/alerts?status=open',
      headers: auth(ctx.token),
    });
    expect(open.statusCode).toBe(200);
    expect(open.json().items).toHaveLength(1);
    expect(open.json().items[0].quantityAtTrigger).toBe(4);
    expect(open.json().items[0].threshold).toBe(5);

    const alertId = open.json().items[0].id as string;
    const ack = await app.inject({
      method: 'POST',
      url: `/api/v1/alerts/${alertId}/acknowledge`,
      headers: auth(ctx.token),
    });
    expect(ack.statusCode).toBe(200);
    expect(ack.json().status).toBe('acknowledged');

    await receive(ctx, 5);

    const stillOpen = await app.inject({
      method: 'GET',
      url: '/api/v1/alerts?status=open',
      headers: auth(ctx.token),
    });
    expect(stillOpen.json().items).toHaveLength(0);

    const resolved = await app.inject({
      method: 'GET',
      url: '/api/v1/alerts?status=resolved',
      headers: auth(ctx.token),
    });
    expect(resolved.json().items).toHaveLength(1);
  });

  it('replays an idempotent receive instead of double-posting', async () => {
    const ctx = await context();
    const headers = { 'idempotency-key': 'receive-once' };

    const first = await receive(ctx, 10, headers);
    const second = await receive(ctx, 10, headers);

    expect(first.statusCode).toBe(201);
    expect(second.statusCode).toBe(201);
    expect(second.json().movement.id).toBe(first.json().movement.id);

    expect(await movementRows(app)).toHaveLength(1);
    expect(await levelOf(app, ctx.variant.id, ctx.warehouse.id)).toBe(10);
  });

  it('rejects the same idempotency key with a different payload', async () => {
    const ctx = await context();
    const headers = { 'idempotency-key': 'payload-bound' };

    await receive(ctx, 10, headers);
    const conflict = await receive(ctx, 11, headers);

    expect(conflict.statusCode).toBe(409);
    expect(conflict.json().code).toBe('IDEMPOTENCY_KEY_REUSED');
  });

  it('keeps levels equal to the ledger sum across a mixed sequence', async () => {
    const ctx = await context();

    await receive(ctx, 20);
    await ship(ctx, 3);
    await app.inject({
      method: 'POST',
      url: '/api/v1/stock/transfer',
      headers: auth(ctx.token),
      payload: {
        variantId: ctx.variant.id,
        fromWarehouseId: ctx.warehouse.id,
        toWarehouseId: ctx.otherWarehouse.id,
        quantity: 5,
      },
    });
    await app.inject({
      method: 'POST',
      url: '/api/v1/stock/adjust',
      headers: auth(ctx.token),
      payload: {
        variantId: ctx.variant.id,
        warehouseId: ctx.otherWarehouse.id,
        delta: 2,
        reason: 'found extra units',
      },
    });

    expect(await levelOf(app, ctx.variant.id, ctx.warehouse.id)).toBe(
      await ledgerSum(app, ctx.variant.id, ctx.warehouse.id),
    );
    expect(await levelOf(app, ctx.variant.id, ctx.otherWarehouse.id)).toBe(
      await ledgerSum(app, ctx.variant.id, ctx.otherWarehouse.id),
    );
  });
});
