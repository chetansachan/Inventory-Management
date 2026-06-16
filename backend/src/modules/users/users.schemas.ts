import { Type, type Static } from '@sinclair/typebox';
import { Timestamp, Uuid } from '../../shared/schemas.js';

export const RoleSchema = Type.Union([
  Type.Literal('staff'),
  Type.Literal('manager'),
  Type.Literal('admin'),
]);

export const UserResponse = Type.Object({
  id: Uuid,
  email: Type.String({ format: 'email' }),
  role: RoleSchema,
  active: Type.Boolean(),
  createdAt: Timestamp,
});
export type UserResponse = Static<typeof UserResponse>;

export const CreateUserBody = Type.Object({
  email: Type.String({ format: 'email', maxLength: 320 }),
  password: Type.String({ minLength: 8, maxLength: 128 }),
  role: Type.Optional(RoleSchema),
});
export type CreateUserBody = Static<typeof CreateUserBody>;

export const UpdateUserBody = Type.Object({
  email: Type.Optional(Type.String({ format: 'email', maxLength: 320 })),
  password: Type.Optional(Type.String({ minLength: 8, maxLength: 128 })),
  role: Type.Optional(RoleSchema),
  active: Type.Optional(Type.Boolean()),
});
export type UpdateUserBody = Static<typeof UpdateUserBody>;

export const ListUsersQuery = Type.Object({
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 200, default: 50 })),
  offset: Type.Optional(Type.Integer({ minimum: 0, default: 0 })),
  role: Type.Optional(RoleSchema),
  active: Type.Optional(Type.Boolean()),
});
export type ListUsersQuery = Static<typeof ListUsersQuery>;

export const UserListResponse = Type.Object({
  items: Type.Array(UserResponse),
  total: Type.Integer(),
  limit: Type.Integer(),
  offset: Type.Integer(),
});
