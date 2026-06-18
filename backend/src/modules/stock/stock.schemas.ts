import { Type, type Static } from '@sinclair/typebox';
import { Nullable, Timestamp, Uuid } from '../../shared/schemas.js';

export const MovementTypeSchema = Type.Union([
  Type.Literal('RECEIPT'),
  Type.Literal('SHIPMENT'),
  Type.Literal('TRANSFER_OUT'),
  Type.Literal('TRANSFER_IN'),
  Type.Literal('ADJUSTMENT'),
]);
export type MovementTypeValue = Static<typeof MovementTypeSchema>;

export const MovementResponse = Type.Object({
  id: Uuid,
  variantId: Uuid,
  warehouseId: Uuid,
  quantityDelta: Type.Integer(),
  type: MovementTypeSchema,
  transferId: Nullable(Uuid),
  referenceType: Nullable(Type.String()),
  referenceId: Nullable(Uuid),
  reason: Nullable(Type.String()),
  createdBy: Nullable(Uuid),
  createdAt: Timestamp,
});
export type MovementResponse = Static<typeof MovementResponse>;

export const StockLevelResponse = Type.Object({
  variantId: Uuid,
  warehouseId: Uuid,
  quantity: Type.Integer(),
  updatedAt: Timestamp,
});
export type StockLevelResponse = Static<typeof StockLevelResponse>;

export const StockLevelRow = Type.Object({
  variantId: Uuid,
  sku: Type.String(),
  warehouseId: Uuid,
  warehouseCode: Type.String(),
  quantity: Type.Integer(),
  reorderLevel: Type.Integer(),
  updatedAt: Timestamp,
});
export type StockLevelRow = Static<typeof StockLevelRow>;

export const StockLevelListResponse = Type.Object({
  items: Type.Array(StockLevelRow),
  total: Type.Integer(),
  limit: Type.Integer(),
  offset: Type.Integer(),
});

export const StockMutationResponse = Type.Object({
  movement: MovementResponse,
  level: StockLevelResponse,
});
export type StockMutationResponse = Static<typeof StockMutationResponse>;

export const ReceiveBody = Type.Object({
  variantId: Uuid,
  warehouseId: Uuid,
  quantity: Type.Integer({ minimum: 1, maximum: 1_000_000 }),
  reason: Type.Optional(Type.String({ maxLength: 500 })),
  referenceType: Type.Optional(Type.String({ maxLength: 64 })),
  referenceId: Type.Optional(Uuid),
});
export type ReceiveBody = Static<typeof ReceiveBody>;

export const ShipBody = Type.Object({
  variantId: Uuid,
  warehouseId: Uuid,
  quantity: Type.Integer({ minimum: 1, maximum: 1_000_000 }),
  reason: Type.Optional(Type.String({ maxLength: 500 })),
});
export type ShipBody = Static<typeof ShipBody>;

export const TransferBody = Type.Object({
  variantId: Uuid,
  fromWarehouseId: Uuid,
  toWarehouseId: Uuid,
  quantity: Type.Integer({ minimum: 1, maximum: 1_000_000 }),
  reason: Type.Optional(Type.String({ maxLength: 500 })),
});
export type TransferBody = Static<typeof TransferBody>;

export const AdjustBody = Type.Object({
  variantId: Uuid,
  warehouseId: Uuid,
  countedQuantity: Type.Optional(Type.Integer({ minimum: 0, maximum: 1_000_000 })),
  delta: Type.Optional(
    Type.Integer({ minimum: -1_000_000, maximum: 1_000_000, not: { const: 0 } }),
  ),
  reason: Type.String({ minLength: 3, maxLength: 500 }),
});
export type AdjustBody = Static<typeof AdjustBody>;

export const ListLevelsQuery = Type.Object({
  variantId: Type.Optional(Uuid),
  warehouseId: Type.Optional(Uuid),
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 200, default: 50 })),
  offset: Type.Optional(Type.Integer({ minimum: 0, default: 0 })),
});
export type ListLevelsQuery = Static<typeof ListLevelsQuery>;

export const ListMovementsQuery = Type.Object({
  variantId: Type.Optional(Uuid),
  warehouseId: Type.Optional(Uuid),
  type: Type.Optional(MovementTypeSchema),
  from: Type.Optional(Timestamp),
  to: Type.Optional(Timestamp),
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 200, default: 50 })),
  after: Type.Optional(Type.String({ maxLength: 512 })),
});
export type ListMovementsQuery = Static<typeof ListMovementsQuery>;

export const MovementListResponse = Type.Object({
  items: Type.Array(MovementResponse),
  nextCursor: Nullable(Type.String()),
});
