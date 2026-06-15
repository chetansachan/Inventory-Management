import { sql } from 'kysely';
import { buildApp } from '../src/app.js';
import { hashPassword } from '../src/shared/password.js';

const PASSWORD = 'password123';
const EMAIL = 'demo-manager@inventory.local';

const app = await buildApp({ logger: false, docs: false });
await app.ready();

try {
  const passwordHash = await hashPassword(PASSWORD);

  await app.db
    .insertInto('users')
    .values({ email: EMAIL, passwordHash, role: 'manager' })
    .onConflict((oc) => oc.column('email').doUpdateSet({ passwordHash, role: 'manager' }))
    .execute();

  const warehouse = await app.db
    .insertInto('warehouses')
    .values({ code: 'DEMO-WH', name: 'Demo Warehouse' })
    .onConflict((oc) => oc.column('code').doUpdateSet({ name: 'Demo Warehouse' }))
    .returningAll()
    .executeTakeFirstOrThrow();

  const product = await app.db
    .insertInto('products')
    .values({ name: 'Demo Widget' })
    .returningAll()
    .executeTakeFirstOrThrow();

  // A fresh SKU every run keeps the demo starting from zero (the ledger is append-only).
  const sku = `DEMO-${Date.now()}`;
  const variant = await app.db
    .insertInto('productVariants')
    .values({ productId: product.id, sku, attributes: { size: 'M' }, reorderLevel: 2 })
    .returningAll()
    .executeTakeFirstOrThrow();

  const login = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    payload: { email: EMAIL, password: PASSWORD },
  });
  if (login.statusCode !== 200) throw new Error(`login failed: ${login.body}`);

  const headers = { authorization: `Bearer ${login.json().accessToken}` };

  const received = await app.inject({
    method: 'POST',
    url: '/api/v1/stock/receive',
    headers: { ...headers, 'idempotency-key': `demo-${sku}` },
    payload: { variantId: variant.id, warehouseId: warehouse.id, quantity: 5 },
  });
  console.log(`receive 5 -> ${received.statusCode} (level ${received.json().level.quantity})`);

  const results = await Promise.all(
    Array.from({ length: 10 }, () =>
      app.inject({
        method: 'POST',
        url: '/api/v1/stock/ship',
        headers,
        payload: { variantId: variant.id, warehouseId: warehouse.id, quantity: 1 },
      }),
    ),
  );

  const shipped = results.filter((result) => result.statusCode === 201).length;
  const rejected = results.filter((result) => result.statusCode === 409).length;

  console.log('');
  console.log('10 concurrent shipments of 1 unit, starting from 5 on hand');
  console.log(`  201 created      : ${shipped}`);
  console.log(`  409 insufficient : ${rejected}`);

  const level = await app.db
    .selectFrom('stockLevels')
    .select('quantity')
    .where('variantId', '=', variant.id)
    .where('warehouseId', '=', warehouse.id)
    .executeTakeFirst();

  const ledger = await sql<{ total: string }>`
    select coalesce(sum(quantity_delta), 0) as total
      from stock_movements
     where variant_id = ${variant.id}::uuid
       and warehouse_id = ${warehouse.id}::uuid
  `.execute(app.db);

  console.log(`  cached level    : ${level?.quantity}`);
  console.log(`  ledger sum      : ${Number(ledger.rows[0]?.total ?? 0)}`);
  console.log('');
  console.log(`ledger rows for ${sku}:`);
  const rows = await app.db
    .selectFrom('stockMovements')
    .select(['type', 'quantityDelta', 'createdAt'])
    .where('variantId', '=', variant.id)
    .where('warehouseId', '=', warehouse.id)
    .orderBy('createdAt', 'asc')
    .execute();
  console.table(rows);
} finally {
  await app.close();
}
