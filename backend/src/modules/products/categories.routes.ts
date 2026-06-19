import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { ErrorResponse, UuidParam } from '../../shared/schemas.js';
import {
  CategoryListQuery,
  CategoryListResponse,
  CategoryResponse,
  CreateCategoryBody,
  UpdateCategoryBody,
} from './products.schemas.js';
import { createCategory, getCategories, patchCategory } from './categories.service.js';

const categoryRoutes: FastifyPluginAsyncTypebox = async (app) => {
  app.get(
    '/',
    {
      schema: {
        tags: ['Catalog'],
        security: [{ bearerAuth: [] }],
        querystring: CategoryListQuery,
        response: { 200: CategoryListResponse, 401: ErrorResponse },
      },
      preHandler: [app.authenticate],
    },
    async (request) => getCategories(app, request.query),
  );

  app.post(
    '/',
    {
      schema: {
        tags: ['Catalog'],
        security: [{ bearerAuth: [] }],
        body: CreateCategoryBody,
        response: {
          201: CategoryResponse,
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
      const category = await createCategory(app, request.ctx, request.body);
      return reply.status(201).send(category);
    },
  );

  app.patch(
    '/:id',
    {
      schema: {
        tags: ['Catalog'],
        security: [{ bearerAuth: [] }],
        params: UuidParam,
        body: UpdateCategoryBody,
        response: {
          200: CategoryResponse,
          400: ErrorResponse,
          401: ErrorResponse,
          403: ErrorResponse,
          404: ErrorResponse,
          409: ErrorResponse,
        },
      },
      preHandler: [app.authenticate, app.authorize('manager')],
    },
    async (request) => patchCategory(app, request.ctx, request.params.id, request.body),
  );
};

export default categoryRoutes;
