import type { FastifyInstance } from 'fastify';
import { sql } from 'kysely';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  accessTokenFor,
  auth,
  buildTestApp,
  createUser,
  createVariant,
  createWarehouse,
  resetDb,
} from '../helpers/app.js';

describe('ledger integrity', () => {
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

  async function stockContext() {
    const user = await createUser(app, 'manager');
    const warehouse = await createWarehouse(app);
    const { variant } = await createVariant(app);

    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/stock/receive',
      headers: auth(accessTokenFor(app, user)),
      payload: { variantId: variant.id, warehouseId: warehouse.id, quantity: 5 },
    });
    expect(res.statusCode).toBe(201);

    return { warehouseId: warehouse.id, variantId: variant.id };
  }

  it('refuses UPDATE and DELETE on stock_movements', async () => {
    await stockContext();

    await expect(
      sql`update stock_movements set quantity_delta = 99`.execute(app.db),
    ).rejects.toMatchObject({ code: '42501' });

    await expect(sql`delete from stock_movements`.execute(app.db)).rejects.toMatchObject({
      code: '42501',
    });
  });

  it('enforces non-negative levels in the database', async () => {
    const ctx = await stockContext();

    await expect(
      sql`update stock_levels set quantity = -1
          where variant_id = ${ctx.variantId}::uuid
            and warehouse_id = ${ctx.warehouseId}::uuid`.execute(app.db),
    ).rejects.toMatchObject({ code: '23514' });
  });

  it('enforces movement sign rules in the database', async () => {
    const ctx = await stockContext();

    await expect(
      sql`insert into stock_movements (variant_id, warehouse_id, quantity_delta, type)
          values (${ctx.variantId}::uuid, ${ctx.warehouseId}::uuid, 1, 'SHIPMENT')`.execute(
        app.db,
      ),
    ).rejects.toMatchObject({ code: '23514' });

    await expect(
      sql`insert into stock_movements (variant_id, warehouse_id, quantity_delta, type)
          values (${ctx.variantId}::uuid, ${ctx.warehouseId}::uuid, 1, 'TRANSFER_IN')`.execute(
        app.db,
      ),
    ).rejects.toMatchObject({ code: '23514' });
  });

  it('keeps the reconciliation view in sync with levels', async () => {
    await stockContext();

    const drift = await sql<{ count: string }>`
      select count(*) as count
        from stock_levels sl
        full outer join stock_ledger_totals t
          on t.variant_id = sl.variant_id and t.warehouse_id = sl.warehouse_id
       where coalesce(sl.quantity, 0) <> coalesce(t.quantity, 0)
    `.execute(app.db);

    expect(Number(drift.rows[0]?.count)).toBe(0);
  });
});
