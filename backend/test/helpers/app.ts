import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { sql } from 'kysely';
import { buildApp } from '../../src/app.js';
import { hashPassword } from '../../src/shared/password.js';
import type { Role } from '../../src/shared/roles.js';

export const TEST_PASSWORD = 'password123';

export async function buildTestApp(): Promise<FastifyInstance> {
  return buildApp({ logger: false, docs: false });
}

const TABLES = [
  'audit_logs',
  'idempotency_keys',
  'outbox_messages',
  'low_stock_alerts',
  'purchase_order_lines',
  'purchase_orders',
  'stock_levels',
  'stock_movements',
  'refresh_tokens',
  'product_variants',
  'products',
  'categories',
  'suppliers',
  'warehouses',
  'users',
];

export async function resetDb(app: FastifyInstance): Promise<void> {
  await sql
    .raw(`truncate table ${TABLES.join(', ')} restart identity cascade`)
    .execute(app.db);
}

export interface TestUser {
  id: string;
  email: string;
  role: Role;
  password: string;
}

export async function createUser(
  app: FastifyInstance,
  role: Role = 'admin',
  email: string = `${role}-${randomUUID()}@test.local`,
): Promise<TestUser> {
  const passwordHash = await hashPassword(TEST_PASSWORD);
  const user = await app.db
    .insertInto('users')
    .values({ email, passwordHash, role })
    .returningAll()
    .executeTakeFirstOrThrow();

  return { id: user.id, email: user.email, role: user.role, password: TEST_PASSWORD };
}

export function accessTokenFor(app: FastifyInstance, user: TestUser): string {
  return app.jwt.sign({ sub: user.id, email: user.email, role: user.role, type: 'access' });
}

export function auth(token: string): { authorization: string } {
  return { authorization: `Bearer ${token}` };
}

export async function createWarehouse(
  app: FastifyInstance,
  overrides: { code?: string; name?: string } = {},
) {
  return app.db
    .insertInto('warehouses')
    .values({
      code: overrides.code ?? `WH-${randomUUID().slice(0, 8)}`,
      name: overrides.name ?? 'Test Warehouse',
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function createVariant(
  app: FastifyInstance,
  overrides: { sku?: string; reorderLevel?: number; unitCostCents?: number } = {},
) {
  const product = await app.db
    .insertInto('products')
    .values({ name: `Product ${randomUUID().slice(0, 8)}` })
    .returningAll()
    .executeTakeFirstOrThrow();

  const variant = await app.db
    .insertInto('productVariants')
    .values({
      productId: product.id,
      sku: overrides.sku ?? `SKU-${randomUUID()}`,
      attributes: { size: 'M' },
      unitCostCents: overrides.unitCostCents ?? 100,
      reorderLevel: overrides.reorderLevel ?? 0,
    })
    .returningAll()
    .executeTakeFirstOrThrow();

  return { product, variant };
}

export async function createSupplier(app: FastifyInstance, name = 'Test Supplier') {
  return app.db
    .insertInto('suppliers')
    .values({ name })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function levelOf(
  app: FastifyInstance,
  variantId: string,
  warehouseId: string,
): Promise<number | undefined> {
  const row = await app.db
    .selectFrom('stockLevels')
    .select('quantity')
    .where('variantId', '=', variantId)
    .where('warehouseId', '=', warehouseId)
    .executeTakeFirst();
  return row?.quantity;
}

export async function ledgerSum(
  app: FastifyInstance,
  variantId: string,
  warehouseId: string,
): Promise<number> {
  const result = await sql<{ total: string | number | null }>`
    select coalesce(sum(quantity_delta), 0) as total
      from stock_movements
     where variant_id = ${variantId}::uuid
       and warehouse_id = ${warehouseId}::uuid
  `.execute(app.db);

  return Number(result.rows[0]?.total ?? 0);
}

export async function movementRows(app: FastifyInstance) {
  return app.db.selectFrom('stockMovements').selectAll().orderBy('createdAt', 'asc').execute();
}
