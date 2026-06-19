import type { UpdateObject } from 'kysely';
import type { DB } from '../../db/types.js';
import type { DbOrTrx } from '../../shared/pagination.js';
import { toIso } from '../../shared/serialization.js';
import type { WarehouseResponse } from './warehouses.schemas.js';

export interface WarehouseRow {
  id: string;
  code: string;
  name: string;
  address: string | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export function toWarehouseResponse(row: WarehouseRow): WarehouseResponse {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    address: row.address,
    active: row.active,
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  };
}

export function findWarehouseById(db: DbOrTrx, id: string) {
  return db.selectFrom('warehouses').selectAll().where('id', '=', id).executeTakeFirst();
}

export function findActiveWarehouseById(db: DbOrTrx, id: string) {
  return db
    .selectFrom('warehouses')
    .selectAll()
    .where('id', '=', id)
    .where('active', '=', true)
    .executeTakeFirst();
}

export function insertWarehouse(
  db: DbOrTrx,
  values: { code: string; name: string; address?: string | null },
) {
  return db
    .insertInto('warehouses')
    .values({ code: values.code, name: values.name, address: values.address ?? null })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export function updateWarehouse(
  db: DbOrTrx,
  id: string,
  patch: { code?: string; name?: string; address?: string | null; active?: boolean },
) {
  const values: UpdateObject<DB, 'warehouses'> = {};
  if (patch.code !== undefined) values.code = patch.code;
  if (patch.name !== undefined) values.name = patch.name;
  if (patch.address !== undefined) values.address = patch.address;
  if (patch.active !== undefined) values.active = patch.active;

  if (Object.keys(values).length === 0) return findWarehouseById(db, id);

  return db
    .updateTable('warehouses')
    .set(values)
    .where('id', '=', id)
    .returningAll()
    .executeTakeFirst();
}

export async function listWarehouses(
  db: DbOrTrx,
  filters: { limit: number; offset: number; active?: boolean; q?: string },
) {
  let base = db.selectFrom('warehouses');
  if (filters.active !== undefined) base = base.where('active', '=', filters.active);
  if (filters.q) {
    const pattern = `%${filters.q}%`;
    base = base.where((eb) =>
      eb.or([eb('name', 'ilike', pattern), eb('code', 'ilike', pattern)]),
    );
  }

  const [items, countRow] = await Promise.all([
    base
      .selectAll()
      .orderBy('createdAt', 'desc')
      .limit(filters.limit)
      .offset(filters.offset)
      .execute(),
    base.select(({ fn }) => fn.countAll<string>().as('count')).executeTakeFirst(),
  ]);

  return { items, total: Number(countRow?.count ?? 0) };
}
