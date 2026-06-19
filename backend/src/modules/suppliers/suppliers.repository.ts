import type { UpdateObject } from 'kysely';
import type { DB } from '../../db/types.js';
import type { DbOrTrx } from '../../shared/pagination.js';
import { toIso } from '../../shared/serialization.js';
import type { SupplierResponse } from './suppliers.schemas.js';

export interface SupplierRow {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export function toSupplierResponse(row: SupplierRow): SupplierResponse {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    address: row.address,
    notes: row.notes,
    active: row.active,
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  };
}

export function findSupplierById(db: DbOrTrx, id: string) {
  return db.selectFrom('suppliers').selectAll().where('id', '=', id).executeTakeFirst();
}

export function findActiveSupplierById(db: DbOrTrx, id: string) {
  return db
    .selectFrom('suppliers')
    .selectAll()
    .where('id', '=', id)
    .where('active', '=', true)
    .executeTakeFirst();
}

export function insertSupplier(db: DbOrTrx, values: Omit<SupplierRow, 'id' | 'active' | 'createdAt' | 'updatedAt'>) {
  return db.insertInto('suppliers').values(values).returningAll().executeTakeFirstOrThrow();
}

export function updateSupplier(
  db: DbOrTrx,
  id: string,
  patch: Partial<Pick<SupplierRow, 'name' | 'email' | 'phone' | 'address' | 'notes' | 'active'>>,
) {
  const values: UpdateObject<DB, 'suppliers'> = {};
  if (patch.name !== undefined) values.name = patch.name;
  if (patch.email !== undefined) values.email = patch.email;
  if (patch.phone !== undefined) values.phone = patch.phone;
  if (patch.address !== undefined) values.address = patch.address;
  if (patch.notes !== undefined) values.notes = patch.notes;
  if (patch.active !== undefined) values.active = patch.active;

  if (Object.keys(values).length === 0) return findSupplierById(db, id);

  return db
    .updateTable('suppliers')
    .set(values)
    .where('id', '=', id)
    .returningAll()
    .executeTakeFirst();
}

export async function listSuppliers(
  db: DbOrTrx,
  filters: { limit: number; offset: number; active?: boolean; q?: string },
) {
  let base = db.selectFrom('suppliers');
  if (filters.active !== undefined) base = base.where('active', '=', filters.active);
  if (filters.q) {
    const pattern = `%${filters.q}%`;
    base = base.where((eb) =>
      eb.or([eb('name', 'ilike', pattern), eb('email', 'ilike', pattern)]),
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
