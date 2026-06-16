import type { UpdateObject } from 'kysely';
import type { DB } from '../../db/types.js';
import type { DbOrTrx } from '../../shared/pagination.js';
import type { Role } from '../../shared/roles.js';
import type { UserResponse } from './users.schemas.js';
import { toIso } from '../../shared/serialization.js';

export interface UserRow {
  id: string;
  email: string;
  passwordHash: string;
  role: Role;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export function toUserResponse(row: UserRow): UserResponse {
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    active: row.active,
    createdAt: toIso(row.createdAt),
  };
}

export function findUserByEmail(db: DbOrTrx, email: string) {
  return db
    .selectFrom('users')
    .selectAll()
    .where('email', '=', email.toLowerCase())
    .executeTakeFirst();
}

export function findUserById(db: DbOrTrx, id: string) {
  return db.selectFrom('users').selectAll().where('id', '=', id).executeTakeFirst();
}

export function insertUser(
  db: DbOrTrx,
  values: { email: string; passwordHash: string; role: Role },
) {
  return db
    .insertInto('users')
    .values({ ...values, email: values.email.toLowerCase() })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export function updateUser(
  db: DbOrTrx,
  id: string,
  patch: { email?: string; passwordHash?: string; role?: Role; active?: boolean },
) {
  const values: UpdateObject<DB, 'users'> = {};
  if (patch.email !== undefined) values.email = patch.email.toLowerCase();
  if (patch.passwordHash !== undefined) values.passwordHash = patch.passwordHash;
  if (patch.role !== undefined) values.role = patch.role;
  if (patch.active !== undefined) values.active = patch.active;
  if (Object.keys(values).length === 0) {
    return findUserById(db, id);
  }
  return db.updateTable('users').set(values).where('id', '=', id).returningAll().executeTakeFirst();
}

export async function listUsers(
  db: DbOrTrx,
  filters: { limit: number; offset: number; role?: Role; active?: boolean },
) {
  let base = db.selectFrom('users');
  if (filters.role) base = base.where('role', '=', filters.role);
  if (filters.active !== undefined) base = base.where('active', '=', filters.active);

  const [items, countRow] = await Promise.all([
    base.selectAll().orderBy('createdAt', 'desc').limit(filters.limit).offset(filters.offset).execute(),
    base.select(({ fn }) => fn.countAll<string>().as('count')).executeTakeFirst(),
  ]);

  return { items, total: Number(countRow?.count ?? 0) };
}
