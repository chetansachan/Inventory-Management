import type { paths } from './schema';

type JsonResponse<T> = T extends { content: { 'application/json': infer R } } ? R : never;

export type User = JsonResponse<paths['/api/v1/auth/me']['get']['responses'][200]>;
export type TokenPair = JsonResponse<paths['/api/v1/auth/login']['post']['responses'][200]>;
export type UserRole = User['role'];

export type LoginBody = paths['/api/v1/auth/login']['post']['requestBody']['content']['application/json'];
export type RefreshBody =
  paths['/api/v1/auth/refresh']['post']['requestBody']['content']['application/json'];

export type Product = JsonResponse<paths['/api/v1/products/{id}']['get']['responses'][200]>;
export type ProductPage = JsonResponse<paths['/api/v1/products/']['get']['responses'][200]>;
export type Variant = JsonResponse<paths['/api/v1/variants/{id}']['get']['responses'][200]>;
export type VariantPage = JsonResponse<paths['/api/v1/products/{id}/variants']['get']['responses'][200]>;
export type CategoryPage = JsonResponse<paths['/api/v1/categories/']['get']['responses'][200]>;
export type Category = CategoryPage['items'][number];
export type Warehouse = JsonResponse<paths['/api/v1/warehouses/{id}']['get']['responses'][200]>;
export type WarehousePage = JsonResponse<paths['/api/v1/warehouses/']['get']['responses'][200]>;
export type Supplier = JsonResponse<paths['/api/v1/suppliers/{id}']['get']['responses'][200]>;
export type SupplierPage = JsonResponse<paths['/api/v1/suppliers/']['get']['responses'][200]>;

export type CreateProductBody =
  paths['/api/v1/products/']['post']['requestBody']['content']['application/json'];
export type CreateVariantBody =
  paths['/api/v1/products/{id}/variants']['post']['requestBody']['content']['application/json'];
export type CreateWarehouseBody =
  paths['/api/v1/warehouses/']['post']['requestBody']['content']['application/json'];
export type CreateSupplierBody =
  paths['/api/v1/suppliers/']['post']['requestBody']['content']['application/json'];

export type StockLevel = JsonResponse<paths['/api/v1/stock/']['get']['responses'][200]>['items'][number];
export type StockLevelPage = JsonResponse<paths['/api/v1/stock/']['get']['responses'][200]>;
export type StockMutation = JsonResponse<paths['/api/v1/stock/receive']['post']['responses'][201]>;
export type Movement = StockMutation['movement'];
export type MovementPage = JsonResponse<paths['/api/v1/stock/movements']['get']['responses'][200]>;

export type ReceiveBody =
  paths['/api/v1/stock/receive']['post']['requestBody']['content']['application/json'];
export type ShipBody =
  paths['/api/v1/stock/ship']['post']['requestBody']['content']['application/json'];
export type TransferBody =
  paths['/api/v1/stock/transfer']['post']['requestBody']['content']['application/json'];
export type AdjustBody =
  paths['/api/v1/stock/adjust']['post']['requestBody']['content']['application/json'];

export type PurchaseOrder = JsonResponse<paths['/api/v1/purchase-orders/{id}']['get']['responses'][200]>;
export type PurchaseOrderPage = JsonResponse<paths['/api/v1/purchase-orders/']['get']['responses'][200]>;
export type PurchaseOrderLine = PurchaseOrder['lines'][number];
export type CreatePurchaseOrderBody =
  paths['/api/v1/purchase-orders/']['post']['requestBody']['content']['application/json'];
export type ReceivePurchaseOrderBody =
  paths['/api/v1/purchase-orders/{id}/receive']['post']['requestBody']['content']['application/json'];

export type Alert = JsonResponse<paths['/api/v1/alerts/']['get']['responses'][200]>['items'][number];
export type AlertPage = JsonResponse<paths['/api/v1/alerts/']['get']['responses'][200]>;
export type AuditLog = JsonResponse<paths['/api/v1/audit-logs/']['get']['responses'][200]>['items'][number];
export type AuditLogPage = JsonResponse<paths['/api/v1/audit-logs/']['get']['responses'][200]>;
export type ImportReport = JsonResponse<paths['/api/v1/import/products']['post']['responses'][200]>;
export type ErrorBody = JsonResponse<paths['/api/v1/stock/receive']['post']['responses'][409]>;
