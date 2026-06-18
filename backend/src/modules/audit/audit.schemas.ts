import { Type, type Static } from '@sinclair/typebox';
import { Nullable, PaginationQuery, Timestamp, Uuid } from '../../shared/schemas.js';

const JsonValue = Type.Union([
  Type.Object({}, { additionalProperties: true }),
  Type.Null(),
]);

export const AuditLogResponse = Type.Object({
  id: Uuid,
  actorId: Nullable(Uuid),
  action: Type.String(),
  entityType: Type.String(),
  entityId: Type.String(),
  before: JsonValue,
  after: JsonValue,
  requestId: Nullable(Type.String()),
  ip: Nullable(Type.String()),
  createdAt: Timestamp,
});
export type AuditLogResponse = Static<typeof AuditLogResponse>;

export const ListAuditLogsQuery = Type.Composite([
  PaginationQuery,
  Type.Object({
    entityType: Type.Optional(Type.String({ maxLength: 100 })),
    entityId: Type.Optional(Type.String({ maxLength: 100 })),
    actorId: Type.Optional(Uuid),
    action: Type.Optional(Type.String({ maxLength: 100 })),
    from: Type.Optional(Timestamp),
    to: Type.Optional(Timestamp),
  }),
]);
export type ListAuditLogsQuery = Static<typeof ListAuditLogsQuery>;

export const AuditLogListResponse = Type.Object({
  items: Type.Array(AuditLogResponse),
  nextCursor: Nullable(Type.String()),
});
