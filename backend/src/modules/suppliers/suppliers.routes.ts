import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { ErrorResponse, UuidParam } from '../../shared/schemas.js';
import {
  CreateSupplierBody,
  ListSuppliersQuery,
  SupplierListResponse,
  SupplierResponse,
  UpdateSupplierBody,
} from './suppliers.schemas.js';
import {
  createSupplier,
  deactivateSupplier,
  getSupplier,
  getSuppliers,
  patchSupplier,
} from './suppliers.service.js';

const supplierRoutes: FastifyPluginAsyncTypebox = async (app) => {
  app.get(
    '/',
    {
      schema: {
        tags: ['Suppliers'],
        security: [{ bearerAuth: [] }],
        querystring: ListSuppliersQuery,
        response: { 200: SupplierListResponse, 401: ErrorResponse },
      },
      preHandler: [app.authenticate],
    },
    async (request) => getSuppliers(app, request.query),
  );

  app.post(
    '/',
    {
      schema: {
        tags: ['Suppliers'],
        security: [{ bearerAuth: [] }],
        body: CreateSupplierBody,
        response: {
          201: SupplierResponse,
          400: ErrorResponse,
          401: ErrorResponse,
          403: ErrorResponse,
        },
      },
      preHandler: [app.authenticate, app.authorize('manager')],
    },
    async (request, reply) => {
      const supplier = await createSupplier(app, request.ctx, request.body);
      return reply.status(201).send(supplier);
    },
  );

  app.get(
    '/:id',
    {
      schema: {
        tags: ['Suppliers'],
        security: [{ bearerAuth: [] }],
        params: UuidParam,
        response: { 200: SupplierResponse, 401: ErrorResponse, 404: ErrorResponse },
      },
      preHandler: [app.authenticate],
    },
    async (request) => getSupplier(app, request.params.id),
  );

  app.patch(
    '/:id',
    {
      schema: {
        tags: ['Suppliers'],
        security: [{ bearerAuth: [] }],
        params: UuidParam,
        body: UpdateSupplierBody,
        response: {
          200: SupplierResponse,
          400: ErrorResponse,
          401: ErrorResponse,
          403: ErrorResponse,
          404: ErrorResponse,
        },
      },
      preHandler: [app.authenticate, app.authorize('manager')],
    },
    async (request) => patchSupplier(app, request.ctx, request.params.id, request.body),
  );

  app.delete(
    '/:id',
    {
      schema: {
        tags: ['Suppliers'],
        security: [{ bearerAuth: [] }],
        params: UuidParam,
        response: {
          200: SupplierResponse,
          401: ErrorResponse,
          403: ErrorResponse,
          404: ErrorResponse,
        },
      },
      preHandler: [app.authenticate, app.authorize('manager')],
    },
    async (request) => deactivateSupplier(app, request.ctx, request.params.id),
  );
};

export default supplierRoutes;
