import { Type, type Static } from '@sinclair/typebox';
import { Timestamp, Uuid } from '../../shared/schemas.js';

const NullableString = (maxLength: number) =>
  Type.Union([Type.String({ maxLength }), Type.Null()]);

export const SupplierResponse = Type.Object({
  id: Uuid,
  name: Type.String(),
  email: Type.Union([Type.String(), Type.Null()]),
  phone: Type.Union([Type.String(), Type.Null()]),
  address: Type.Union([Type.String(), Type.Null()]),
  notes: Type.Union([Type.String(), Type.Null()]),
  active: Type.Boolean(),
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type SupplierResponse = Static<typeof SupplierResponse>;

export const CreateSupplierBody = Type.Object({
  name: Type.String({ minLength: 1, maxLength: 200 }),
  email: Type.Optional(Type.String({ format: 'email', maxLength: 320 })),
  phone: Type.Optional(Type.String({ maxLength: 40 })),
  address: Type.Optional(Type.String({ maxLength: 500 })),
  notes: Type.Optional(Type.String({ maxLength: 2000 })),
});
export type CreateSupplierBody = Static<typeof CreateSupplierBody>;

export const UpdateSupplierBody = Type.Object({
  name: Type.Optional(Type.String({ minLength: 1, maxLength: 200 })),
  email: Type.Optional(NullableString(320)),
  phone: Type.Optional(NullableString(40)),
  address: Type.Optional(NullableString(500)),
  notes: Type.Optional(NullableString(2000)),
  active: Type.Optional(Type.Boolean()),
});
export type UpdateSupplierBody = Static<typeof UpdateSupplierBody>;

export const ListSuppliersQuery = Type.Object({
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 200, default: 50 })),
  offset: Type.Optional(Type.Integer({ minimum: 0, default: 0 })),
  active: Type.Optional(Type.Boolean()),
  q: Type.Optional(Type.String({ maxLength: 200 })),
});
export type ListSuppliersQuery = Static<typeof ListSuppliersQuery>;

export const SupplierListResponse = Type.Object({
  items: Type.Array(SupplierResponse),
  total: Type.Integer(),
  limit: Type.Integer(),
  offset: Type.Integer(),
});
