import type { UpdateObject } from 'kysely';
import type { DB, JsonObject } from '../../db/types.js';
import type { DbOrTrx } from '../../shared/pagination.js';
import { toIso } from '../../shared/serialization.js';
import type {
  CategoryResponse,
  ProductResponse,
  VariantResponse,
} from './products.schemas.js';

interface CategoryRow {
  id: string;
  parentId: string | null;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

interface ProductRow {
  id: string;
  name: string;
  description: string | null;
  categoryId: string | null;
  active: boolean;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

interface VariantRow {
  id: string;
  productId: string;
  sku: string;
  attributes: JsonObject;
  barcode: string | null;
  unitCostCents: number;
  reorderLevel: number;
  active: boolean;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export const toCategoryResponse = (row: CategoryRow): CategoryResponse => ({
  id: row.id,
  parentId: row.parentId,
  name: row.name,
  createdAt: toIso(row.createdAt),
  updatedAt: toIso(row.updatedAt),
});

export const toProductResponse = (row: ProductRow): ProductResponse => ({
  id: row.id,
  name: row.name,
  description: row.description,
  categoryId: row.categoryId,
  active: row.active,
  version: row.version,
  createdAt: toIso(row.createdAt),
  updatedAt: toIso(row.updatedAt),
});

export const toVariantResponse = (row: VariantRow): VariantResponse => ({
  id: row.id,
  productId: row.productId,
  sku: row.sku,
  attributes: row.attributes,
  barcode: row.barcode,
  unitCostCents: row.unitCostCents,
  reorderLevel: row.reorderLevel,
  active: row.active,
  version: row.version,
  createdAt: toIso(row.createdAt),
  updatedAt: toIso(row.updatedAt),
});

/* categories */

export const findCategoryById = (db: DbOrTrx, id: string) =>
  db.selectFrom('categories').selectAll().where('id', '=', id).executeTakeFirst();

export const insertCategory = (
  db: DbOrTrx,
  values: { name: string; parentId: string | null },
) => db.insertInto('categories').values(values).returningAll().executeTakeFirstOrThrow();

export const updateCategory = (
  db: DbOrTrx,
  id: string,
  patch: { name?: string; parentId?: string | null },
) => {
  const values: UpdateObject<DB, 'categories'> = {};
  if (patch.name !== undefined) values.name = patch.name;
  if (patch.parentId !== undefined) values.parentId = patch.parentId;
  if (Object.keys(values).length === 0) return findCategoryById(db, id);
  return db
    .updateTable('categories')
    .set(values)
    .where('id', '=', id)
    .returningAll()
    .executeTakeFirst();
};

export async function listCategories(db: DbOrTrx, limit: number, offset: number) {
  const [items, countRow] = await Promise.all([
    db.selectFrom('categories').selectAll().orderBy('name', 'asc').limit(limit).offset(offset).execute(),
    db.selectFrom('categories').select(({ fn }) => fn.countAll<string>().as('count')).executeTakeFirst(),
  ]);
  return { items, total: Number(countRow?.count ?? 0) };
}

/* products */

export const findProductById = (db: DbOrTrx, id: string) =>
  db.selectFrom('products').selectAll().where('id', '=', id).executeTakeFirst();

export const insertProduct = (
  db: DbOrTrx,
  values: { name: string; description: string | null; categoryId: string | null },
) => db.insertInto('products').values(values).returningAll().executeTakeFirstOrThrow();

export function updateProduct(
  db: DbOrTrx,
  id: string,
  expectedVersion: number,
  patch: {
    name?: string;
    description?: string | null;
    categoryId?: string | null;
    active?: boolean;
  },
) {
  const values: UpdateObject<DB, 'products'> = {};
  if (patch.name !== undefined) values.name = patch.name;
  if (patch.description !== undefined) values.description = patch.description;
  if (patch.categoryId !== undefined) values.categoryId = patch.categoryId;
  if (patch.active !== undefined) values.active = patch.active;

  return db
    .updateTable('products')
    .set((eb) => ({ ...values, version: eb('version', '+', 1) }))
    .where('id', '=', id)
    .where('version', '=', expectedVersion)
    .returningAll()
    .executeTakeFirst();
}

export async function listProducts(
  db: DbOrTrx,
  filters: {
    limit: number;
    offset: number;
    q?: string;
    categoryId?: string;
    active?: boolean;
  },
) {
  let base = db.selectFrom('products');
  if (filters.categoryId) base = base.where('categoryId', '=', filters.categoryId);
  if (filters.active !== undefined) base = base.where('active', '=', filters.active);
  if (filters.q) base = base.where('name', 'ilike', `%${filters.q}%`);

  const [items, countRow] = await Promise.all([
    base
      .selectAll()
      .orderBy('name', 'asc')
      .limit(filters.limit)
      .offset(filters.offset)
      .execute(),
    base.select(({ fn }) => fn.countAll<string>().as('count')).executeTakeFirst(),
  ]);
  return { items, total: Number(countRow?.count ?? 0) };
}

/* variants */

export const findVariantById = (db: DbOrTrx, id: string) =>
  db.selectFrom('productVariants').selectAll().where('id', '=', id).executeTakeFirst();

export const findVariantBySku = (db: DbOrTrx, sku: string) =>
  db.selectFrom('productVariants').selectAll().where('sku', '=', sku).executeTakeFirst();

export const insertVariant = (
  db: DbOrTrx,
  values: {
    productId: string;
    sku: string;
    attributes: JsonObject;
    barcode: string | null;
    unitCostCents: number;
    reorderLevel: number;
  },
) =>
  db
    .insertInto('productVariants')
    .values(values)
    .returningAll()
    .executeTakeFirstOrThrow();

export function updateVariant(
  db: DbOrTrx,
  id: string,
  expectedVersion: number,
  patch: {
    sku?: string;
    attributes?: JsonObject;
    barcode?: string | null;
    unitCostCents?: number;
    reorderLevel?: number;
    active?: boolean;
  },
) {
  const values: UpdateObject<DB, 'productVariants'> = {};
  if (patch.sku !== undefined) values.sku = patch.sku;
  if (patch.attributes !== undefined) values.attributes = patch.attributes;
  if (patch.barcode !== undefined) values.barcode = patch.barcode;
  if (patch.unitCostCents !== undefined) values.unitCostCents = patch.unitCostCents;
  if (patch.reorderLevel !== undefined) values.reorderLevel = patch.reorderLevel;
  if (patch.active !== undefined) values.active = patch.active;

  return db
    .updateTable('productVariants')
    .set((eb) => ({ ...values, version: eb('version', '+', 1) }))
    .where('id', '=', id)
    .where('version', '=', expectedVersion)
    .returningAll()
    .executeTakeFirst();
}

export async function listVariants(
  db: DbOrTrx,
  productId: string,
  filters: { limit: number; offset: number; active?: boolean },
) {
  let base = db.selectFrom('productVariants').where('productId', '=', productId);
  if (filters.active !== undefined) base = base.where('active', '=', filters.active);

  const [items, countRow] = await Promise.all([
    base
      .selectAll()
      .orderBy('sku', 'asc')
      .limit(filters.limit)
      .offset(filters.offset)
      .execute(),
    base.select(({ fn }) => fn.countAll<string>().as('count')).executeTakeFirst(),
  ]);
  return { items, total: Number(countRow?.count ?? 0) };
}
