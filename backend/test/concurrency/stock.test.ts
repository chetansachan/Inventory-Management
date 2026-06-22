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
} from '../helpers/app.js';

describe('concurrency', () => {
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

  async function setup(reorderLevel = 0) {
    const user = await createUser(app, 'manager');
    const warehouse = await createWarehouse(app, { code: 'WH-A' });
    const other = await createWarehouse(app, { code: 'WH-B' });
    const { variant } = await createVariant(app, { reorderLevel });
    return {
      token: accessTokenFor(app, user),
      warehouseId: warehouse.id,
      otherWarehouseId: other.id,
      variantId: variant.id,
    };
  }

  function post(token: string, url: string, payload: Record<string, unknown>) {
    return app.inject({ method: 'POST', url, headers: auth(token), payload });
  }

  it('lets exactly five of ten parallel shipments through when stock is five', async () => {
    const ctx = await setup();

    const received = await post(ctx.token, '/api/v1/stock/receive', {
      variantId: ctx.variantId,
      warehouseId: ctx.warehouseId,
      quantity: 5,
    });
    expect(received.statusCode).toBe(201);

    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        post(ctx.token, '/api/v1/stock/ship', {
          variantId: ctx.variantId,
          warehouseId: ctx.warehouseId,
          quantity: 1,
        }),
      ),
    );

    const succeeded = results.filter((result) => result.statusCode === 201);
    const rejected = results.filter((result) => result.statusCode === 409);

    expect(succeeded).toHaveLength(5);
    expect(rejected).toHaveLength(5);
    expect(rejected.every((result) => result.json().code === 'INSUFFICIENT_STOCK')).toBe(true);

    expect(await levelOf(app, ctx.variantId, ctx.warehouseId)).toBe(0);
    expect(await ledgerSum(app, ctx.variantId, ctx.warehouseId)).toBe(0);

    const movements = await movementRows(app);
    expect(movements).toHaveLength(6); // one receipt + five shipments
    expect(movements.filter((row) => row.quantityDelta === -1)).toHaveLength(5);
  });

  it('never leaves stock negative under heavier contention', async () => {
    const ctx = await setup();
    await post(ctx.token, '/api/v1/stock/receive', {
      variantId: ctx.variantId,
      warehouseId: ctx.warehouseId,
      quantity: 7,
    });

    const results = await Promise.all(
      Array.from({ length: 25 }, () =>
        post(ctx.token, '/api/v1/stock/ship', {
          variantId: ctx.variantId,
          warehouseId: ctx.warehouseId,
          quantity: 2,
        }),
      ),
    );

    const succeeded = results.filter((result) => result.statusCode === 201);
    expect(succeeded).toHaveLength(3);
    expect(results.every((result) => [201, 409].includes(result.statusCode))).toBe(true);

    const level = await levelOf(app, ctx.variantId, ctx.warehouseId);
    expect(level).toBe(1);
    expect(await ledgerSum(app, ctx.variantId, ctx.warehouseId)).toBe(1);
  });

  it('does not deadlock when transfers run in opposite directions', async () => {
    const ctx = await setup();

    for (const warehouseId of [ctx.warehouseId, ctx.otherWarehouseId]) {
      const res = await post(ctx.token, '/api/v1/stock/receive', {
        variantId: ctx.variantId,
        warehouseId,
        quantity: 50,
      });
      expect(res.statusCode).toBe(201);
    }

    const operations = Array.from({ length: 20 }, (_, index) =>
      index % 2 === 0
        ? post(ctx.token, '/api/v1/stock/transfer', {
            variantId: ctx.variantId,
            fromWarehouseId: ctx.warehouseId,
            toWarehouseId: ctx.otherWarehouseId,
            quantity: 1,
          })
        : post(ctx.token, '/api/v1/stock/transfer', {
            variantId: ctx.variantId,
            fromWarehouseId: ctx.otherWarehouseId,
            toWarehouseId: ctx.warehouseId,
            quantity: 1,
          }),
    );

    const results = await Promise.all(operations);
    const failures = results.filter((result) => result.statusCode !== 201);
    expect(failures.map((result) => [result.statusCode, result.body])).toEqual([]);

    const sourceLevel = await levelOf(app, ctx.variantId, ctx.warehouseId);
    const destinationLevel = await levelOf(app, ctx.variantId, ctx.otherWarehouseId);
    expect(sourceLevel).toBe(50);
    expect(destinationLevel).toBe(50);
    expect(await ledgerSum(app, ctx.variantId, ctx.warehouseId)).toBe(sourceLevel);
  });
});
