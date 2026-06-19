import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import { ErrorResponse, UuidParam } from '../../shared/schemas.js';
import {
  CreateProductBody,
  CreateVariantBody,
  ListProductsQuery,
  ProductListResponse,
  ProductResponse,
  UpdateProductBody,
  VariantListResponse,
  VariantResponse,
} from './products.schemas.js';
import {
  createProduct,
  deactivateProduct,
  getProduct,
  getProducts,
  patchProduct,
} from './products.service.js';
import { createVariant, getVariants } from './variants.service.js';

const VariantListQuery = Type.Object({
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 200, default: 50 })),
  offset: Type.Optional(Type.Integer({ minimum: 0, default: 0 })),
  active: Type.Optional(Type.Boolean()),
});

const DeleteProductQuery = Type.Object({ version: Type.Integer({ minimum: 1 }) });

const productRoutes: FastifyPluginAsyncTypebox = async (app) => {
  app.get(
    '/',
    {
      schema: {
        tags: ['Catalog'],
        security: [{ bearerAuth: [] }],
        querystring: ListProductsQuery,
        response: { 200: ProductListResponse, 401: ErrorResponse },
      },
      preHandler: [app.authenticate],
    },
    async (request) => getProducts(app, request.query),
  );

  app.post(
    '/',
    {
      schema: {
        tags: ['Catalog'],
        security: [{ bearerAuth: [] }],
        body: CreateProductBody,
        response: {
          201: ProductResponse,
          400: ErrorResponse,
          401: ErrorResponse,
          403: ErrorResponse,
          404: ErrorResponse,
        },
      },
      preHandler: [app.authenticate, app.authorize('manager')],
    },
    async (request, reply) => {
      const product = await createProduct(app, request.ctx, request.body);
      return reply.status(201).send(product);
    },
  );

  app.get(
    '/:id',
    {
      schema: {
        tags: ['Catalog'],
        security: [{ bearerAuth: [] }],
        params: UuidParam,
        response: { 200: ProductResponse, 401: ErrorResponse, 404: ErrorResponse },
      },
      preHandler: [app.authenticate],
    },
    async (request) => getProduct(app, request.params.id),
  );

  app.patch(
    '/:id',
    {
      schema: {
        tags: ['Catalog'],
        security: [{ bearerAuth: [] }],
        params: UuidParam,
        body: UpdateProductBody,
        response: {
          200: ProductResponse,
          400: ErrorResponse,
          401: ErrorResponse,
          403: ErrorResponse,
          404: ErrorResponse,
          409: ErrorResponse,
        },
      },
      preHandler: [app.authenticate, app.authorize('manager')],
    },
    async (request) => patchProduct(app, request.ctx, request.params.id, request.body),
  );

  app.delete(
    '/:id',
    {
      schema: {
        tags: ['Catalog'],
        security: [{ bearerAuth: [] }],
        params: UuidParam,
        querystring: DeleteProductQuery,
        response: {
          200: ProductResponse,
          400: ErrorResponse,
          401: ErrorResponse,
          403: ErrorResponse,
          404: ErrorResponse,
          409: ErrorResponse,
        },
      },
      preHandler: [app.authenticate, app.authorize('manager')],
    },
    async (request) =>
      deactivateProduct(app, request.ctx, request.params.id, request.query.version),
  );

  app.get(
    '/:id/variants',
    {
      schema: {
        tags: ['Catalog'],
        security: [{ bearerAuth: [] }],
        params: UuidParam,
        querystring: VariantListQuery,
        response: {
          200: VariantListResponse,
          401: ErrorResponse,
          404: ErrorResponse,
        },
      },
      preHandler: [app.authenticate],
    },
    async (request) => getVariants(app, request.params.id, request.query),
  );

  app.post(
    '/:id/variants',
    {
      schema: {
        tags: ['Catalog'],
        security: [{ bearerAuth: [] }],
        params: UuidParam,
        body: CreateVariantBody,
        response: {
          201: VariantResponse,
          400: ErrorResponse,
          401: ErrorResponse,
          403: ErrorResponse,
          404: ErrorResponse,
          409: ErrorResponse,
        },
      },
      preHandler: [app.authenticate, app.authorize('manager')],
    },
    async (request, reply) => {
      const variant = await createVariant(app, request.ctx, request.params.id, request.body);
      return reply.status(201).send(variant);
    },
  );
};

export default productRoutes;
