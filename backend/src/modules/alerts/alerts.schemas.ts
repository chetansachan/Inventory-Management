import { Type, type Static } from '@sinclair/typebox';
import { Nullable, Timestamp, Uuid } from '../../shared/schemas.js';

export const AlertStatusSchema = Type.Union([
  Type.Literal('open'),
  Type.Literal('acknowledged'),
  Type.Literal('resolved'),
]);

export const AlertResponse = Type.Object({
  id: Uuid,
  variantId: Uuid,
  sku: Type.String(),
  warehouseId: Uuid,
  warehouseCode: Type.String(),
  quantityAtTrigger: Type.Integer(),
  threshold: Type.Integer(),
  status: AlertStatusSchema,
  createdAt: Timestamp,
  acknowledgedBy: Nullable(Uuid),
  acknowledgedAt: Nullable(Timestamp),
  resolvedAt: Nullable(Timestamp),
});
export type AlertResponse = Static<typeof AlertResponse>;

export const ListAlertsQuery = Type.Object({
  status: Type.Optional(AlertStatusSchema),
  variantId: Type.Optional(Uuid),
  warehouseId: Type.Optional(Uuid),
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 200, default: 50 })),
  offset: Type.Optional(Type.Integer({ minimum: 0, default: 0 })),
});
export type ListAlertsQuery = Static<typeof ListAlertsQuery>;

export const AlertListResponse = Type.Object({
  items: Type.Array(AlertResponse),
  total: Type.Integer(),
  limit: Type.Integer(),
  offset: Type.Integer(),
});
