import { Type, type Static } from '@sinclair/typebox';

export const ProductImportRow = Type.Object({
  sku: Type.String({ minLength: 1, maxLength: 64 }),
  product: Type.String({ minLength: 1, maxLength: 200 }),
  category: Type.Optional(Type.String({ maxLength: 120 })),
  attributes: Type.Optional(Type.String({ maxLength: 4000 })),
  barcode: Type.Optional(Type.String({ maxLength: 128 })),
  unit_cost_cents: Type.Optional(Type.Integer({ minimum: 0 })),
  reorder_level: Type.Optional(Type.Integer({ minimum: 0 })),
});
export type ProductImportRow = Static<typeof ProductImportRow>;

export const StockImportRow = Type.Object({
  sku: Type.String({ minLength: 1, maxLength: 64 }),
  warehouse_code: Type.String({ minLength: 1, maxLength: 32 }),
  quantity: Type.Integer({ minimum: 0, maximum: 1_000_000 }),
});
export type StockImportRow = Static<typeof StockImportRow>;

export const ImportRowError = Type.Object({
  row: Type.Integer(),
  message: Type.String(),
});
export type ImportRowError = Static<typeof ImportRowError>;

export const ImportReport = Type.Object({
  dryRun: Type.Boolean(),
  totalRows: Type.Integer(),
  validRows: Type.Integer(),
  importedRows: Type.Integer(),
  errors: Type.Array(ImportRowError),
});
export type ImportReport = Static<typeof ImportReport>;

export const ImportQuery = Type.Object({
  dryRun: Type.Optional(Type.Boolean({ default: false })),
});
export type ImportQuery = Static<typeof ImportQuery>;

export const EXPORT_MAX_PAGE = 500;
