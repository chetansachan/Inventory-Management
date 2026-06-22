import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  accessTokenFor,
  auth,
  buildTestApp,
  createUser,
  createWarehouse,
  levelOf,
  resetDb,
} from '../helpers/app.js';

const PRODUCTS_CSV = [
  'sku,product,category,unit_cost_cents,reorder_level',
  'CSV-1,CSV Widget,Gadgets,100,2',
  'CSV-2,CSV Widget,Gadgets,150,2',
].join('\n');

const STOCK_CSV = ['sku,warehouse_code,quantity', 'CSV-1,WH-CSV,7', 'CSV-2,WH-CSV,3'].join('\n');

function multipart(body: string) {
  const boundary = '----inventoryTestBoundary';
  const payload = [
    `--${boundary}`,
    'Content-Disposition: form-data; name="file"; filename="import.csv"',
    'Content-Type: text/csv',
    '',
    body,
    `--${boundary}--`,
    '',
  ].join('\r\n');

  return { boundary, payload };
}

describe('csv import and export', () => {
  let app: FastifyInstance;
  let token: string;
  let warehouseCode: string;

  beforeAll(async () => {
    app = await buildTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDb(app);
    const user = await createUser(app, 'manager');
    token = accessTokenFor(app, user);
    const warehouse = await createWarehouse(app, { code: 'WH-CSV' });
    warehouseCode = warehouse.code;
  });

  async function upload(path: string, csv: string) {
    const { boundary, payload } = multipart(csv);
    return app.inject({
      method: 'POST',
      url: path,
      headers: {
        ...auth(token),
        'content-type': `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    });
  }

  it('validates a product import without writing when dryRun=true', async () => {
    const res = await upload('/api/v1/import/products?dryRun=true', PRODUCTS_CSV);

    expect(res.statusCode).toBe(200);
    const report = res.json();
    expect(report.dryRun).toBe(true);
    expect(report.totalRows).toBe(2);
    expect(report.validRows).toBe(2);
    expect(report.importedRows).toBe(0);
    expect(report.errors).toEqual([]);

    const variants = await app.db.selectFrom('productVariants').selectAll().execute();
    expect(variants).toHaveLength(0);
  });

  it('imports products and reports row errors without partial writes', async () => {
    const res = await upload('/api/v1/import/products', PRODUCTS_CSV);
    expect(res.statusCode).toBe(200);
    expect(res.json().importedRows).toBe(2);

    const variants = await app.db.selectFrom('productVariants').selectAll().execute();
    expect(variants.map((variant) => variant.sku).sort()).toEqual(['CSV-1', 'CSV-2']);

    const products = await app.db.selectFrom('products').selectAll().execute();
    expect(products).toHaveLength(1);

    const again = await upload('/api/v1/import/products', PRODUCTS_CSV);
    expect(again.statusCode).toBe(422);
    expect(again.json().importedRows).toBe(0);
    expect(again.json().errors[0].message).toContain('already exists');
  });

  it('imports opening stock through the ledger', async () => {
    await upload('/api/v1/import/products', PRODUCTS_CSV);

    const res = await upload('/api/v1/import/stock', STOCK_CSV);
    expect(res.statusCode).toBe(200);
    expect(res.json().importedRows).toBe(2);

    const variants = await app.db
      .selectFrom('productVariants')
      .selectAll()
      .where('sku', '=', 'CSV-1')
      .executeTakeFirstOrThrow();
    const warehouse = await app.db
      .selectFrom('warehouses')
      .selectAll()
      .where('code', '=', warehouseCode)
      .executeTakeFirstOrThrow();

    expect(await levelOf(app, variants.id, warehouse.id)).toBe(7);

    const movements = await app.db.selectFrom('stockMovements').selectAll().execute();
    expect(movements).toHaveLength(2);
    expect(movements.every((movement) => movement.type === 'RECEIPT')).toBe(true);
    expect(movements.every((movement) => movement.referenceType === 'csv_import')).toBe(true);
  });

  it('reports unknown SKUs instead of importing partial rows', async () => {
    const res = await upload('/api/v1/import/stock', STOCK_CSV);

    expect(res.statusCode).toBe(422);
    expect(res.json().importedRows).toBe(0);
    expect(res.json().errors.length).toBeGreaterThan(0);
    expect(await app.db.selectFrom('stockMovements').selectAll().execute()).toHaveLength(0);
  });

  it('streams CSV exports', async () => {
    await upload('/api/v1/import/products', PRODUCTS_CSV);

    const products = await app.inject({
      method: 'GET',
      url: '/api/v1/export/products',
      headers: auth(token),
    });

    expect(products.statusCode).toBe(200);
    expect(products.headers['content-type']).toContain('text/csv');
    expect(products.headers['content-disposition']).toContain('products.csv');
    expect(products.body.split('\n')[0]).toBe(
      'sku,product,category,attributes,barcode,unit_cost_cents,reorder_level,active',
    );
    expect(products.body).toContain('CSV-1');

    const movements = await app.inject({
      method: 'GET',
      url: '/api/v1/export/movements',
      headers: auth(token),
    });
    expect(movements.statusCode).toBe(200);
    expect(movements.body).toContain('movement_id');
  });
});
