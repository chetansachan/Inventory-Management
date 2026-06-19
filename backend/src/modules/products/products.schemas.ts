import { Type, type Static } from '@sinclair/typebox';
import { Timestamp, Uuid, Nullable } from '../../shared/schemas.js';

export const CategoryResponse = Type.Object({
  id: Uuid,
  parentId: Type.Union([Uuid, Type.Null()]),
  name: Type.String(),
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type CategoryResponse = Static<typeof CategoryResponse>;

export const CreateCategoryBody = Type.Object({
  name: Type.String({ minLength: 1, maxLength: 120 }),
  parentId: Type.Optional(Uuid),
});
export type CreateCategoryBody = Static<typeof CreateCategoryBody>;

export const UpdateCategoryBody = Type.Object({
  name: Type.Optional(Type.String({ minLength: 1, maxLength: 120 })),
  parentId: Type.Optional(Type.Union([Uuid, Type.Null()])),
});
export type UpdateCategoryBody = Static<typeof UpdateCategoryBody>;

export const CategoryListQuery = Type.Object({
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 200, default: 100 })),
  offset: Type.Optional(Type.Integer({ minimum: 0, default: 0 })),
});
export type CategoryListQuery = Static<typeof CategoryListQuery>;

export const CategoryListResponse = Type.Object({
  items: Type.Array(CategoryResponse),
  total: Type.Integer(),
  limit: Type.Integer(),
  offset: Type.Integer(),
});

export const ProductResponse = Type.Object({
  id: Uuid,
  name: Type.String(),
  description: Type.Union([Type.String(), Type.Null()]),
  categoryId: Type.Union([Uuid, Type.Null()]),
  active: Type.Boolean(),
  version: Type.Integer(),
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type ProductResponse = Static<typeof ProductResponse>;

export const CreateProductBody = Type.Object({
  name: Type.String({ minLength: 1, maxLength: 200 }),
  description: Type.Optional(Type.String({ maxLength: 4000 })),
  categoryId: Type.Optional(Uuid),
});
export type CreateProductBody = Static<typeof CreateProductBody>;

export const UpdateProductBody = Type.Object({
  version: Type.Integer({ minimum: 1 }),
  name: Type.Optional(Type.String({ minLength: 1, maxLength: 200 })),
  description: Type.Optional(Nullable(Type.String({ maxLength: 4000 }))),
  categoryId: Type.Optional(Nullable(Uuid)),
  active: Type.Optional(Type.Boolean()),
});
export type UpdateProductBody = Static<typeof UpdateProductBody>;

export const ListProductsQuery = Type.Object({
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 200, default: 50 })),
  offset: Type.Optional(Type.Integer({ minimum: 0, default: 0 })),
  q: Type.Optional(Type.String({ maxLength: 200 })),
  categoryId: Type.Optional(Uuid),
  active: Type.Optional(Type.Boolean()),
});
export type ListProductsQuery = Static<typeof ListProductsQuery>;

export const ProductListResponse = Type.Object({
  items: Type.Array(ProductResponse),
  total: Type.Integer(),
  limit: Type.Integer(),
  offset: Type.Integer(),
});

export const VariantAttributes = Type.Record(Type.String(), Type.Unknown());

export const VariantResponse = Type.Object({
  id: Uuid,
  productId: Uuid,
  sku: Type.String(),
  attributes: VariantAttributes,
  barcode: Type.Union([Type.String(), Type.Null()]),
  unitCostCents: Type.Integer(),
  reorderLevel: Type.Integer(),
  active: Type.Boolean(),
  version: Type.Integer(),
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type VariantResponse = Static<typeof VariantResponse>;

export const CreateVariantBody = Type.Object({
  sku: Type.String({ minLength: 1, maxLength: 64 }),
  attributes: Type.Optional(VariantAttributes),
  barcode: Type.Optional(Type.String({ minLength: 1, maxLength: 128 })),
  unitCostCents: Type.Optional(Type.Integer({ minimum: 0 })),
  reorderLevel: Type.Optional(Type.Integer({ minimum: 0 })),
});
export type CreateVariantBody = Static<typeof CreateVariantBody>;

export const UpdateVariantBody = Type.Object({
  version: Type.Integer({ minimum: 1 }),
  sku: Type.Optional(Type.String({ minLength: 1, maxLength: 64 })),
  attributes: Type.Optional(VariantAttributes),
  barcode: Type.Optional(Nullable(Type.String({ maxLength: 128 }))),
  unitCostCents: Type.Optional(Type.Integer({ minimum: 0 })),
  reorderLevel: Type.Optional(Type.Integer({ minimum: 0 })),
  active: Type.Optional(Type.Boolean()),
});
export type UpdateVariantBody = Static<typeof UpdateVariantBody>;

export const VariantListResponse = Type.Object({
  items: Type.Array(VariantResponse),
  total: Type.Integer(),
  limit: Type.Integer(),
  offset: Type.Integer(),
});
