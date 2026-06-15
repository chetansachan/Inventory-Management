import { Type, type Static, type TSchema } from '@sinclair/typebox';

export const Uuid = Type.String({ format: 'uuid' });

export const Timestamp = Type.String({ format: 'date-time' });

export const ErrorResponse = Type.Object({
  statusCode: Type.Integer(),
  code: Type.String(),
  message: Type.String(),
  details: Type.Optional(Type.Unknown()),
});
export type ErrorResponse = Static<typeof ErrorResponse>;

export const UuidParam = Type.Object({ id: Uuid });
export type UuidParam = Static<typeof UuidParam>;

export const PaginationQuery = Type.Object({
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 200, default: 50 })),
  after: Type.Optional(Type.String({ maxLength: 512, description: 'Opaque keyset cursor' })),
});
export type PaginationQuery = Static<typeof PaginationQuery>;

export function cursorPage<T extends TSchema>(item: T) {
  return Type.Object({
    items: Type.Array(item),
    nextCursor: Type.Union([Type.String(), Type.Null()]),
  });
}

export const MessageResponse = Type.Object({ message: Type.String() });

export const Nullable = <T extends TSchema>(schema: T) =>
  Type.Union([schema, Type.Null()]);
