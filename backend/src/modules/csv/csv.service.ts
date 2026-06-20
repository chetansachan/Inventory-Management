import { randomUUID } from 'node:crypto';
import { Value } from '@sinclair/typebox/value';
import type { FastifyInstance } from 'fastify';
import type { JsonObject } from '../../db/types.js';
import { writeAudit } from '../../shared/audit.js';
import type { RequestContext } from '../../plugins/request-context.js';
import type { DbOrTrx } from '../../shared/pagination.js';
import { addToLevel, insertMovement } from '../stock/stock.repository.js';
import { syncLowStockAlert } from '../stock/stock.alerts.js';
import {
  EXPORT_MAX_PAGE,
  ProductImportRow,
  StockImportRow,
  type ImportReport,
  type ImportRowError,
  type ProductImportRow as ProductRow,
  type StockImportRow as StockRow,
} from './csv.schemas.js';

class ImportAbort extends Error {
  constructor(readonly errors: ImportRowError[]) {
    super('import aborted');
  }
}

class DryRunRollback extends Error {}

function optionalString(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  const text = String(value).trim();
  return text.length === 0 ? undefined : text;
}

function optionalInt(value: unknown): number | undefined {
  const text = optionalString(value);
  if (text === undefined) return undefined;
  const parsed = Number(text);
  return Number.isInteger(parsed) ? parsed : Number.NaN;
}

function describeErrors(schema: Parameters<typeof Value.Errors>[0], value: unknown): string {
  const errors = [...Value.Errors(schema, value)].slice(0, 3);
  if (errors.length === 0) return 'invalid row';
  return errors.map((error) => `${error.path || '/'}: ${error.message}`).join('; ');
}

function parseProductRows(records: Record<string, string>[]) {
  const rows: { row: number; value: ProductRow; attributes: JsonObject }[] = [];
  const errors: ImportRowError[] = [];

  records.forEach((record, index) => {
    const rowNumber = index + 2;
    const candidate = {
      sku: optionalString(record.sku),
      product: optionalString(record.product),
      category: optionalString(record.category),
      attributes: optionalString(record.attributes),
      barcode: optionalString(record.barcode),
      unit_cost_cents: optionalInt(record.unit_cost_cents),
      reorder_level: optionalInt(record.reorder_level),
    };

    if (!Value.Check(ProductImportRow, candidate)) {
      errors.push({ row: rowNumber, message: describeErrors(ProductImportRow, candidate) });
      return;
    }

    let attributes: JsonObject = {};
    if (candidate.attributes) {
      try {
        const parsed = JSON.parse(candidate.attributes) as unknown;
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('attributes must be a JSON object');
        }
        attributes = parsed as JsonObject;
      } catch (error) {
        errors.push({ row: rowNumber, message: `attributes: ${(error as Error).message}` });
        return;
      }
    }

    rows.push({ row: rowNumber, value: candidate, attributes });
  });

  return { rows, errors };
}

function parseStockRows(records: Record<string, string>[]) {
  const rows: { row: number; value: StockRow }[] = [];
  const errors: ImportRowError[] = [];

  records.forEach((record, index) => {
    const rowNumber = index + 2;
    const candidate = {
      sku: optionalString(record.sku),
      warehouse_code: optionalString(record.warehouse_code),
      quantity: optionalInt(record.quantity),
    };

    if (!Value.Check(StockImportRow, candidate)) {
      errors.push({ row: rowNumber, message: describeErrors(StockImportRow, candidate) });
      return;
    }
    rows.push({ row: rowNumber, value: candidate });
  });

  return { rows, errors };
}

export async function importProducts(
  app: FastifyInstance,
  ctx: RequestContext,
  records: Record<string, string>[],
  dryRun: boolean,
): Promise<ImportReport> {
  const { rows, errors } = parseProductRows(records);
  const report: ImportReport = {
    dryRun,
    totalRows: records.length,
    validRows: rows.length,
    importedRows: 0,
    errors,
  };

  if (rows.length === 0 || errors.length > 0) return report;

  try {
    await app.withTransaction(async (trx) => {
      const skus = rows.map((entry) => entry.value.sku);
      const existing = await trx
        .selectFrom('productVariants')
        .select('sku')
        .where('sku', 'in', skus)
        .execute();

      if (existing.length > 0) {
        const existingSet = new Set(existing.map((row) => row.sku));
        const conflicts = rows
          .filter((entry) => existingSet.has(entry.value.sku))
          .map((entry) => ({ row: entry.row, message: `SKU already exists: ${entry.value.sku}` }));
        throw new ImportAbort(conflicts);
      }

      const categoryCache = new Map<string, string>();
      const productCache = new Map<string, string>();

      for (const entry of rows) {
        const row = entry.value;
        let productId = productCache.get(row.product.toLowerCase());
        if (!productId) {
          let categoryId: string | null = null;
          if (row.category) {
            const key = row.category.toLowerCase();
            categoryId = categoryCache.get(key) ?? null;
            if (!categoryId) {
              const existingCategory = await trx
                .selectFrom('categories')
                .select('id')
                .where('name', '=', row.category)
                .where('parentId', 'is', null)
                .executeTakeFirst();
              categoryId =
                existingCategory?.id ??
                (
                  await trx
                    .insertInto('categories')
                    .values({ name: row.category })
                    .returning('id')
                    .executeTakeFirstOrThrow()
                ).id;
              categoryCache.set(key, categoryId);
            }
          }

          const created = await trx
            .insertInto('products')
            .values({ name: row.product, categoryId })
            .returning('id')
            .executeTakeFirstOrThrow();
          productId = created.id;
          productCache.set(row.product.toLowerCase(), productId);
        }

        await trx
          .insertInto('productVariants')
          .values({
            productId,
            sku: row.sku,
            attributes: entry.attributes,
            barcode: row.barcode ?? null,
            unitCostCents: row.unit_cost_cents ?? 0,
            reorderLevel: row.reorder_level ?? 0,
          })
          .execute();
      }

      await writeAudit(trx, ctx, {
        action: 'csv.import_products',
        entityType: 'csv_import',
        entityId: randomUUID(),
        after: { rows: rows.length, dryRun },
      });

      if (dryRun) throw new DryRunRollback();
    });

    if (!dryRun) report.importedRows = rows.length;
  } catch (error) {
    if (error instanceof DryRunRollback) {
      report.dryRun = true;
    } else if (error instanceof ImportAbort) {
      report.errors = error.errors;
      report.importedRows = 0;
    } else {
      throw error;
    }
  }

  return report;
}

export async function importStock(
  app: FastifyInstance,
  ctx: RequestContext,
  records: Record<string, string>[],
  dryRun: boolean,
): Promise<ImportReport> {
  const { rows, errors } = parseStockRows(records);
  const report: ImportReport = {
    dryRun,
    totalRows: records.length,
    validRows: rows.length,
    importedRows: 0,
    errors,
  };

  if (rows.length === 0 || errors.length > 0) return report;

  try {
    await app.withTransaction(async (trx) => {
      const skus = [...new Set(rows.map((entry) => entry.value.sku))];
      const codes = [...new Set(rows.map((entry) => entry.value.warehouse_code))];

      const [variants, warehouses] = await Promise.all([
        trx
          .selectFrom('productVariants')
          .select(['id', 'sku', 'reorderLevel', 'active'])
          .where('sku', 'in', skus)
          .execute(),
        trx
          .selectFrom('warehouses')
          .select(['id', 'code', 'active'])
          .where('code', 'in', codes)
          .execute(),
      ]);

      const variantBySku = new Map(variants.map((variant) => [variant.sku, variant]));
      const warehouseByCode = new Map(warehouses.map((warehouse) => [warehouse.code, warehouse]));

      const rowErrors: ImportRowError[] = [];
      for (const entry of rows) {
        const variant = variantBySku.get(entry.value.sku);
        const warehouse = warehouseByCode.get(entry.value.warehouse_code);
        if (!variant) {
          rowErrors.push({ row: entry.row, message: `Unknown SKU: ${entry.value.sku}` });
        } else if (!variant.active) {
          rowErrors.push({ row: entry.row, message: `Variant is inactive: ${entry.value.sku}` });
        }
        if (!warehouse) {
          rowErrors.push({
            row: entry.row,
            message: `Unknown warehouse code: ${entry.value.warehouse_code}`,
          });
        } else if (!warehouse.active) {
          rowErrors.push({
            row: entry.row,
            message: `Warehouse is inactive: ${entry.value.warehouse_code}`,
          });
        }
      }
      if (rowErrors.length > 0) throw new ImportAbort(rowErrors);

      const batchId = randomUUID();
      for (const entry of rows) {
        const variant = variantBySku.get(entry.value.sku);
        const warehouse = warehouseByCode.get(entry.value.warehouse_code);
        if (!variant || !warehouse) continue;

        const quantity = entry.value.quantity;
        if (quantity === 0) continue;

        await insertMovement(trx, {
          variantId: variant.id,
          warehouseId: warehouse.id,
          quantityDelta: quantity,
          type: 'RECEIPT',
          referenceType: 'csv_import',
          referenceId: batchId,
          reason: 'CSV opening stock import',
          createdBy: ctx.actorId,
        });

        const level = await addToLevel(trx, {
          variantId: variant.id,
          warehouseId: warehouse.id,
          quantity,
        });

        await syncLowStockAlert(trx, {
          variantId: variant.id,
          warehouseId: warehouse.id,
          quantity: level.quantity,
          threshold: variant.reorderLevel,
        });
      }

      await writeAudit(trx, ctx, {
        action: 'csv.import_stock',
        entityType: 'csv_import',
        entityId: batchId,
        after: { rows: rows.length, dryRun },
      });

      if (dryRun) throw new DryRunRollback();
    });

    if (!dryRun) report.importedRows = rows.length;
  } catch (error) {
    if (error instanceof DryRunRollback) {
      report.dryRun = true;
    } else if (error instanceof ImportAbort) {
      report.errors = error.errors;
      report.importedRows = 0;
    } else {
      throw error;
    }
  }

  return report;
}

/* ------------------------------- exports ------------------------------- */

async function* pageThrough<T>(
  fetchPage: (offset: number, limit: number) => Promise<T[]>,
): AsyncGenerator<T> {
  let offset = 0;
  for (;;) {
    const page = await fetchPage(offset, EXPORT_MAX_PAGE);
    if (page.length === 0) return;
    for (const row of page) yield row;
    offset += page.length;
  }
}

export function productExportRows(db: DbOrTrx) {
  return pageThrough(async (offset, limit) => {
    const rows = await db
      .selectFrom('productVariants as v')
      .innerJoin('products as p', 'p.id', 'v.productId')
      .leftJoin('categories as c', 'c.id', 'p.categoryId')
      .select([
        'v.sku as sku',
        'p.name as product',
        'c.name as category',
        'v.attributes as attributes',
        'v.barcode as barcode',
        'v.unitCostCents as unitCostCents',
        'v.reorderLevel as reorderLevel',
        'v.active as active',
      ])
      .orderBy('v.sku', 'asc')
      .limit(limit)
      .offset(offset)
      .execute();

    return rows.map((row) => ({
      sku: row.sku,
      product: row.product,
      category: row.category ?? '',
      attributes: JSON.stringify(row.attributes ?? {}),
      barcode: row.barcode ?? '',
      unit_cost_cents: row.unitCostCents,
      reorder_level: row.reorderLevel,
      active: row.active ? 'true' : 'false',
    }));
  });
}

export function stockExportRows(db: DbOrTrx) {
  return pageThrough(async (offset, limit) => {
    const rows = await db
      .selectFrom('stockLevels as sl')
      .innerJoin('productVariants as pv', 'pv.id', 'sl.variantId')
      .innerJoin('warehouses as w', 'w.id', 'sl.warehouseId')
      .select([
        'pv.sku as sku',
        'w.code as warehouseCode',
        'sl.quantity as quantity',
        'sl.updatedAt as updatedAt',
      ])
      .orderBy('pv.sku', 'asc')
      .orderBy('w.code', 'asc')
      .limit(limit)
      .offset(offset)
      .execute();

    return rows.map((row) => ({
      sku: row.sku,
      warehouse_code: row.warehouseCode,
      quantity: row.quantity,
      updated_at: new Date(row.updatedAt).toISOString(),
    }));
  });
}

export function movementExportRows(db: DbOrTrx) {
  return pageThrough(async (offset, limit) => {
    const rows = await db
      .selectFrom('stockMovements as m')
      .innerJoin('productVariants as pv', 'pv.id', 'm.variantId')
      .innerJoin('warehouses as w', 'w.id', 'm.warehouseId')
      .select([
        'm.createdAt as createdAt',
        'm.id as id',
        'pv.sku as sku',
        'w.code as warehouseCode',
        'm.quantityDelta as quantityDelta',
        'm.type as type',
        'm.reason as reason',
        'm.createdBy as createdBy',
      ])
      .orderBy('m.createdAt', 'asc')
      .orderBy('m.id', 'asc')
      .limit(limit)
      .offset(offset)
      .execute();

    return rows.map((row) => ({
      created_at: new Date(row.createdAt).toISOString(),
      movement_id: row.id,
      sku: row.sku,
      warehouse_code: row.warehouseCode,
      quantity_delta: row.quantityDelta,
      type: row.type,
      reason: row.reason ?? '',
      created_by: row.createdBy ?? '',
    }));
  });
}
