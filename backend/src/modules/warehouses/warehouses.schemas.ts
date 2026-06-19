import { Type, type Static } from '@sinclair/typebox';
import { Timestamp, Uuid } from '../../shared/schemas.js';

export const WarehouseResponse = Type.Object({
  id: Uuid,
  code: Type.String(),
  name: Type.String(),
  address: Type.Union([Type.String(), Type.Null()]),
  active: Type.Boolean(),
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type WarehouseResponse = Static<typeof WarehouseResponse>;

export const CreateWarehouseBody = Type.Object({
  code: Type.String({ minLength: 1, maxLength: 32, pattern: '^[A-Za-z0-9_-]+$' }),
  name: Type.String({ minLength: 1, maxLength: 200 }),
  address: Type.Optional(Type.String({ maxLength: 500 })),
});
export type CreateWarehouseBody = Static<typeof CreateWarehouseBody>;

export const UpdateWarehouseBody = Type.Object({
  code: Type.Optional(Type.String({ minLength: 1, maxLength: 32, pattern: '^[A-Za-z0-9_-]+$' })),
  name: Type.Optional(Type.String({ minLength: 1, maxLength: 200 })),
  address: Type.Optional(Type.Union([Type.String({ maxLength: 500 }), Type.Null()])),
  active: Type.Optional(Type.Boolean()),
});
export type UpdateWarehouseBody = Static<typeof UpdateWarehouseBody>;

export const ListWarehousesQuery = Type.Object({
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 200, default: 50 })),
  offset: Type.Optional(Type.Integer({ minimum: 0, default: 0 })),
  active: Type.Optional(Type.Boolean()),
  q: Type.Optional(Type.String({ maxLength: 200 })),
});
export type ListWarehousesQuery = Static<typeof ListWarehousesQuery>;

export const WarehouseListResponse = Type.Object({
  items: Type.Array(WarehouseResponse),
  total: Type.Integer(),
  limit: Type.Integer(),
  offset: Type.Integer(),
});
