import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { ErrorResponse, UuidParam } from '../../shared/schemas.js';
import {
  CreateWarehouseBody,
  ListWarehousesQuery,
  UpdateWarehouseBody,
  WarehouseListResponse,
  WarehouseResponse,
} from './warehouses.schemas.js';
import {
  createWarehouse,
  deactivateWarehouse,
  getWarehouse,
  getWarehouses,
  patchWarehouse,
} from './warehouses.service.js';

const warehouseRoutes: FastifyPluginAsyncTypebox = async (app) => {
  app.get(
    '/',
    {
      schema: {
        tags: ['Warehouses'],
        security: [{ bearerAuth: [] }],
        querystring: ListWarehousesQuery,
        response: { 200: WarehouseListResponse, 401: ErrorResponse },
      },
      preHandler: [app.authenticate],
    },
    async (request) => getWarehouses(app, request.query),
  );

  app.post(
    '/',
    {
      schema: {
        tags: ['Warehouses'],
        security: [{ bearerAuth: [] }],
        body: CreateWarehouseBody,
        response: {
          201: WarehouseResponse,
          400: ErrorResponse,
          401: ErrorResponse,
          403: ErrorResponse,
          409: ErrorResponse,
        },
      },
      preHandler: [app.authenticate, app.authorize('manager')],
    },
    async (request, reply) => {
      const warehouse = await createWarehouse(app, request.ctx, request.body);
      return reply.status(201).send(warehouse);
    },
  );

  app.get(
    '/:id',
    {
      schema: {
        tags: ['Warehouses'],
        security: [{ bearerAuth: [] }],
        params: UuidParam,
        response: { 200: WarehouseResponse, 401: ErrorResponse, 404: ErrorResponse },
      },
      preHandler: [app.authenticate],
    },
    async (request) => getWarehouse(app, request.params.id),
  );

  app.patch(
    '/:id',
    {
      schema: {
        tags: ['Warehouses'],
        security: [{ bearerAuth: [] }],
        params: UuidParam,
        body: UpdateWarehouseBody,
        response: {
          200: WarehouseResponse,
          400: ErrorResponse,
          401: ErrorResponse,
          403: ErrorResponse,
          404: ErrorResponse,
          409: ErrorResponse,
        },
      },
      preHandler: [app.authenticate, app.authorize('manager')],
    },
    async (request) => patchWarehouse(app, request.ctx, request.params.id, request.body),
  );

  app.delete(
    '/:id',
    {
      schema: {
        tags: ['Warehouses'],
        security: [{ bearerAuth: [] }],
        params: UuidParam,
        response: {
          200: WarehouseResponse,
          401: ErrorResponse,
          403: ErrorResponse,
          404: ErrorResponse,
        },
      },
      preHandler: [app.authenticate, app.authorize('manager')],
    },
    async (request) => deactivateWarehouse(app, request.ctx, request.params.id),
  );
};

export default warehouseRoutes;
