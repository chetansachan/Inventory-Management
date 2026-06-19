import { Type, type Static } from '@sinclair/typebox';
import { Nullable, Timestamp, Uuid } from '../../shared/schemas.js';

export const PurchaseOrderStatusSchema = Type.Union([
  Type.Literal('draft'),
  Type.Literal('submitted'),
  Type.Literal('partially_received'),
  Type.Literal('received'),
  Type.Literal('cancelled'),
]);

export const PurchaseOrderLineResponse = Type.Object({
  id: Uuid,
  purchaseOrderId: Uuid,
  variantId: Uuid,
  sku: Type.String(),
  quantityOrdered: Type.Integer(),
  quantityReceived: Type.Integer(),
  unitCostCents: Type.Integer(),
});
export type PurchaseOrderLineResponse = Static<typeof PurchaseOrderLineResponse>;

export const PurchaseOrderResponse = Type.Object({
  id: Uuid,
  supplierId: Uuid,
  supplierName: Type.String(),
  warehouseId: Uuid,
  warehouseCode: Type.String(),
  status: PurchaseOrderStatusSchema,
  expectedAt: Nullable(Timestamp),
  notes: Nullable(Type.String()),
  version: Type.Integer(),
  createdBy: Nullable(Uuid),
  createdAt: Timestamp,
  updatedAt: Timestamp,
  lines: Type.Array(PurchaseOrderLineResponse),
});
export type PurchaseOrderResponse = Static<typeof PurchaseOrderResponse>;

export const PurchaseOrderLineInput = Type.Object({
  variantId: Uuid,
  quantity: Type.Integer({ minimum: 1, maximum: 1_000_000 }),
  unitCostCents: Type.Integer({ minimum: 0 }),
});
export type PurchaseOrderLineInput = Static<typeof PurchaseOrderLineInput>;

export const CreatePurchaseOrderBody = Type.Object({
  supplierId: Uuid,
  warehouseId: Uuid,
  expectedAt: Type.Optional(Timestamp),
  notes: Type.Optional(Type.String({ maxLength: 2000 })),
  lines: Type.Array(PurchaseOrderLineInput, { minItems: 1, maxItems: 200 }),
});
export type CreatePurchaseOrderBody = Static<typeof CreatePurchaseOrderBody>;

export const UpdatePurchaseOrderBody = Type.Object({
  version: Type.Integer({ minimum: 1 }),
  expectedAt: Type.Optional(Nullable(Timestamp)),
  notes: Type.Optional(Nullable(Type.String({ maxLength: 2000 }))),
  lines: Type.Optional(Type.Array(PurchaseOrderLineInput, { minItems: 1, maxItems: 200 })),
});
export type UpdatePurchaseOrderBody = Static<typeof UpdatePurchaseOrderBody>;

export const VersionBody = Type.Object({ version: Type.Integer({ minimum: 1 }) });
export type VersionBody = Static<typeof VersionBody>;

export const ReceiveLineInput = Type.Object({
  lineId: Uuid,
  quantity: Type.Integer({ minimum: 1, maximum: 1_000_000 }),
});
export type ReceiveLineInput = Static<typeof ReceiveLineInput>;

export const ReceivePurchaseOrderBody = Type.Object({
  lines: Type.Array(ReceiveLineInput, { minItems: 1, maxItems: 200 }),
  reason: Type.Optional(Type.String({ maxLength: 500 })),
});
export type ReceivePurchaseOrderBody = Static<typeof ReceivePurchaseOrderBody>;

export const ListPurchaseOrdersQuery = Type.Object({
  status: Type.Optional(PurchaseOrderStatusSchema),
  supplierId: Type.Optional(Uuid),
  warehouseId: Type.Optional(Uuid),
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 200, default: 50 })),
  offset: Type.Optional(Type.Integer({ minimum: 0, default: 0 })),
});
export type ListPurchaseOrdersQuery = Static<typeof ListPurchaseOrdersQuery>;

export const PurchaseOrderListResponse = Type.Object({
  items: Type.Array(PurchaseOrderResponse),
  total: Type.Integer(),
  limit: Type.Integer(),
  offset: Type.Integer(),
});
