import type { ColumnType, Generated } from 'kysely';
import type { Role } from '../shared/roles.js';

export type MovementType =
  | 'RECEIPT'
  | 'SHIPMENT'
  | 'TRANSFER_OUT'
  | 'TRANSFER_IN'
  | 'ADJUSTMENT';

export type PurchaseOrderStatus =
  | 'draft'
  | 'submitted'
  | 'partially_received'
  | 'received'
  | 'cancelled';

export type AlertStatus = 'open' | 'acknowledged' | 'resolved';

export type OutboxStatus = 'pending' | 'sent' | 'failed';

export type JsonObject = Record<string, unknown>;

export interface UsersTable {
  id: Generated<string>;
  email: string;
  passwordHash: string;
  role: Generated<Role>;
  active: Generated<boolean>;
  createdAt: Generated<Date>;
  updatedAt: Generated<Date>;
}

export interface RefreshTokensTable {
  id: Generated<string>;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  replacedBy: string | null;
  userAgent: string | null;
  ip: string | null;
  createdAt: Generated<Date>;
}

export interface CategoriesTable {
  id: Generated<string>;
  parentId: string | null;
  name: string;
  createdAt: Generated<Date>;
  updatedAt: Generated<Date>;
}

export interface ProductsTable {
  id: Generated<string>;
  name: string;
  description: string | null;
  categoryId: string | null;
  active: Generated<boolean>;
  version: Generated<number>;
  createdAt: Generated<Date>;
  updatedAt: Generated<Date>;
}

export interface ProductVariantsTable {
  id: Generated<string>;
  productId: string;
  sku: string;
  attributes: Generated<JsonObject>;
  barcode: string | null;
  unitCostCents: Generated<number>;
  reorderLevel: Generated<number>;
  active: Generated<boolean>;
  version: Generated<number>;
  createdAt: Generated<Date>;
  updatedAt: Generated<Date>;
}

export interface WarehousesTable {
  id: Generated<string>;
  code: string;
  name: string;
  address: string | null;
  active: Generated<boolean>;
  createdAt: Generated<Date>;
  updatedAt: Generated<Date>;
}

export interface SuppliersTable {
  id: Generated<string>;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
  active: Generated<boolean>;
  createdAt: Generated<Date>;
  updatedAt: Generated<Date>;
}

export interface StockMovementsTable {
  id: Generated<string>;
  variantId: string;
  warehouseId: string;
  quantityDelta: number;
  type: MovementType;
  transferId: string | null;
  referenceType: string | null;
  referenceId: string | null;
  reason: string | null;
  idempotencyKey: string | null;
  createdBy: string | null;
  createdAt: Generated<Date>;
}

export interface StockLevelsTable {
  variantId: string;
  warehouseId: string;
  quantity: number;
  updatedAt: Generated<Date>;
}

export interface PurchaseOrdersTable {
  id: Generated<string>;
  supplierId: string;
  warehouseId: string;
  status: Generated<PurchaseOrderStatus>;
  expectedAt: Date | null;
  notes: string | null;
  version: Generated<number>;
  createdBy: string | null;
  createdAt: Generated<Date>;
  updatedAt: Generated<Date>;
}

export interface PurchaseOrderLinesTable {
  id: Generated<string>;
  purchaseOrderId: string;
  variantId: string;
  quantityOrdered: number;
  quantityReceived: Generated<number>;
  unitCostCents: number;
}

export interface LowStockAlertsTable {
  id: Generated<string>;
  variantId: string;
  warehouseId: string;
  quantityAtTrigger: number;
  threshold: number;
  status: Generated<AlertStatus>;
  createdAt: Generated<Date>;
  acknowledgedBy: string | null;
  acknowledgedAt: Date | null;
  resolvedAt: Date | null;
}

export interface AuditLogsTable {
  id: Generated<string>;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  before: JsonObject | null;
  after: JsonObject | null;
  requestId: string | null;
  ip: string | null;
  createdAt: Generated<Date>;
}

export interface IdempotencyKeysTable {
  actorId: string;
  key: string;
  requestHash: string;
  statusCode: number | null;
  response: ColumnType<JsonObject | null, JsonObject | null, JsonObject | null>;
  createdAt: Generated<Date>;
}

export interface OutboxMessagesTable {
  id: Generated<string>;
  topic: string;
  payload: Generated<JsonObject>;
  status: Generated<OutboxStatus>;
  attempts: Generated<number>;
  availableAt: Generated<Date>;
  error: string | null;
  sentAt: Date | null;
  createdAt: Generated<Date>;
}

export interface DB {
  users: UsersTable;
  refreshTokens: RefreshTokensTable;
  categories: CategoriesTable;
  products: ProductsTable;
  productVariants: ProductVariantsTable;
  warehouses: WarehousesTable;
  suppliers: SuppliersTable;
  stockMovements: StockMovementsTable;
  stockLevels: StockLevelsTable;
  purchaseOrders: PurchaseOrdersTable;
  purchaseOrderLines: PurchaseOrderLinesTable;
  lowStockAlerts: LowStockAlertsTable;
  auditLogs: AuditLogsTable;
  idempotencyKeys: IdempotencyKeysTable;
  outboxMessages: OutboxMessagesTable;
}
