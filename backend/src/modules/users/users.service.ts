import type { FastifyInstance } from 'fastify';
import { NotFoundError } from '../../shared/errors.js';
import { hashPassword } from '../../shared/password.js';
import { writeAudit } from '../../shared/audit.js';
import type { RequestContext } from '../../plugins/request-context.js';
import {
  findUserById,
  insertUser,
  listUsers,
  toUserResponse,
  updateUser,
} from './users.repository.js';
import type { CreateUserBody, ListUsersQuery, UpdateUserBody } from './users.schemas.js';

export async function createUser(
  app: FastifyInstance,
  ctx: RequestContext,
  input: CreateUserBody,
) {
  const passwordHash = await hashPassword(input.password);

  return app.withTransaction(async (trx) => {
    const row = await insertUser(trx, {
      email: input.email,
      passwordHash,
      role: input.role ?? 'staff',
    });
    const response = toUserResponse(row);
    await writeAudit(trx, ctx, {
      action: 'user.create',
      entityType: 'user',
      entityId: row.id,
      after: response,
    });
    return response;
  });
}

export async function getUsers(app: FastifyInstance, filters: ListUsersQuery) {
  const limit = filters.limit ?? 50;
  const offset = filters.offset ?? 0;
  const { items, total } = await listUsers(app.db, {
    limit,
    offset,
    ...(filters.role === undefined ? {} : { role: filters.role }),
    ...(filters.active === undefined ? {} : { active: filters.active }),
  });
  return { items: items.map(toUserResponse), total, limit, offset };
}

export async function getUser(app: FastifyInstance, id: string) {
  const row = await findUserById(app.db, id);
  if (!row) throw new NotFoundError('User', id);
  return toUserResponse(row);
}

export async function patchUser(
  app: FastifyInstance,
  ctx: RequestContext,
  id: string,
  input: UpdateUserBody,
) {
  const passwordHash = input.password ? await hashPassword(input.password) : undefined;

  return app.withTransaction(async (trx) => {
    const before = await findUserById(trx, id);
    if (!before) throw new NotFoundError('User', id);

    const row = await updateUser(trx, id, {
      ...(input.email === undefined ? {} : { email: input.email }),
      ...(passwordHash === undefined ? {} : { passwordHash }),
      ...(input.role === undefined ? {} : { role: input.role }),
      ...(input.active === undefined ? {} : { active: input.active }),
    });
    if (!row) throw new NotFoundError('User', id);

    const after = toUserResponse(row);
    await writeAudit(trx, ctx, {
      action: 'user.update',
      entityType: 'user',
      entityId: id,
      before: toUserResponse(before),
      after,
    });
    return after;
  });
}
