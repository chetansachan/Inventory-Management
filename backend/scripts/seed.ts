import { createDb } from '../src/db/client.js';
import { hashPassword } from '../src/shared/password.js';
import type { Role } from '../src/shared/roles.js';

const PASSWORD = 'password123';

const USERS: { email: string; role: Role }[] = [
  { email: 'admin@inventory.local', role: 'admin' },
  { email: 'manager@inventory.local', role: 'manager' },
  { email: 'staff@inventory.local', role: 'staff' },
];

const db = createDb();

try {
  const passwordHash = await hashPassword(PASSWORD);

  await db.transaction().execute(async (trx) => {
    for (const user of USERS) {
      await trx
        .insertInto('users')
        .values({ email: user.email, passwordHash, role: user.role })
        .onConflict((oc) => oc.column('email').doNothing())
        .execute();
    }

    for (const warehouse of [
      { code: 'WH-MAIN', name: 'Main Warehouse', address: '1 Industrial Way' },
      { code: 'WH-EAST', name: 'East Depot', address: '9 Dock Road' },
    ]) {
      await trx
        .insertInto('warehouses')
        .values(warehouse)
        .onConflict((oc) => oc.column('code').doNothing())
        .execute();
    }

    let category = await trx
      .selectFrom('categories')
      .selectAll()
      .where('name', '=', 'Widgets')
      .where('parentId', 'is', null)
      .executeTakeFirst();

    if (!category) {
      category = await trx
        .insertInto('categories')
        .values({ name: 'Widgets' })
        .returningAll()
        .executeTakeFirstOrThrow();
    }

    let product = await trx
      .selectFrom('products')
      .selectAll()
      .where('name', '=', 'Widget')
      .executeTakeFirst();

    if (!product) {
      product = await trx
        .insertInto('products')
        .values({
          name: 'Widget',
          description: 'Standard widget',
          categoryId: category.id,
        })
        .returningAll()
        .executeTakeFirstOrThrow();
    }

    for (const variant of [
      { sku: 'WIDGET-S', attributes: { size: 'S', color: 'blue' }, unitCostCents: 450, reorderLevel: 5 },
      { sku: 'WIDGET-M', attributes: { size: 'M', color: 'blue' }, unitCostCents: 500, reorderLevel: 5 },
      { sku: 'WIDGET-L', attributes: { size: 'L', color: 'red' }, unitCostCents: 550, reorderLevel: 3 },
    ]) {
      await trx
        .insertInto('productVariants')
        .values({ productId: product.id, ...variant })
        .onConflict((oc) => oc.column('sku').doNothing())
        .execute();
    }

    const supplier = await trx
      .selectFrom('suppliers')
      .selectAll()
      .where('name', '=', 'Acme Parts')
      .executeTakeFirst();

    if (!supplier) {
      await trx
        .insertInto('suppliers')
        .values({
          name: 'Acme Parts',
          email: 'sales@acme.test',
          phone: '+1-555-0100',
          address: '42 Supply Chain Blvd',
        })
        .execute();
    }
  });

  console.log('seed complete');
  console.log('  warehouses: WH-MAIN, WH-EAST');
  console.log('  products:   Widget (WIDGET-S, WIDGET-M, WIDGET-L)');
  console.log(`  users:      ${USERS.map((user) => `${user.email} (${user.role})`).join(', ')}`);
  console.log(`  password:   ${PASSWORD}`);
} finally {
  await db.destroy();
}
