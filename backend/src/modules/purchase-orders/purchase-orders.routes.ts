import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import type { FastifyRequest } from 'fastify';
import { ErrorResponse, UuidParam } from '../../shared/schemas.js';
import {
  CreatePurchaseOrderBody,
  ListPurchaseOrdersQuery,
  PurchaseOrderListResponse,
  PurchaseOrderResponse,
  ReceivePurchaseOrderBody,
  UpdatePurchaseOrderBody,
  VersionBody,
} from './purchase-orders.schemas.js';
import {
  cancelPurchaseOrder,
  createPurchaseOrder,
  getPurchaseOrder,
  getPurchaseOrders,
  receivePurchaseOrder,
  submitPurchaseOrder,
  updatePurchaseOrder,
} from './purchase-orders.service.js';

function idempotencyKeyOf(request: FastifyRequest): string | undefined {
  const header = request.headers['idempotency-key'];
  const value = Array.isArray(header) ? header[0] : header;
  return value && value.length > 0 ? value : undefined;
}

const purchaseOrderRoutes: FastifyPluginAsyncTypebox = async (app) => {
  app.get(
    '/',
    {
      schema: {
        tags: ['Purchase Orders'],
        security: [{ bearerAuth: [] }],
        querystring: ListPurchaseOrdersQuery,
        response: { 200: PurchaseOrderListResponse, 401: ErrorResponse },
      },
      preHandler: [app.authenticate],
    },
    async (request) => getPurchaseOrders(app, request.query),
  );

  app.post(
    '/',
    {
      schema: {
        tags: ['Purchase Orders'],
        security: [{ bearerAuth: [] }],
        body: CreatePurchaseOrderBody,
        response: {
          201: PurchaseOrderResponse,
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
      const order = await createPurchaseOrder(app, request.ctx, request.body);
      return reply.status(201).send(order);
    },
  );

  app.get(
    '/:id',
    {
      schema: {
        tags: ['Purchase Orders'],
        security: [{ bearerAuth: [] }],
        params: UuidParam,
        response: { 200: PurchaseOrderResponse, 401: ErrorResponse, 404: ErrorResponse },
      },
      preHandler: [app.authenticate],
    },
    async (request) => getPurchaseOrder(app, request.params.id),
  );

  app.patch(
    '/:id',
    {
      schema: {
        tags: ['Purchase Orders'],
        security: [{ bearerAuth: [] }],
        params: UuidParam,
        body: UpdatePurchaseOrderBody,
        response: {
          200: PurchaseOrderResponse,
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
      updatePurchaseOrder(app, request.ctx, request.params.id, request.body),
  );

  app.post(
    '/:id/submit',
    {
      schema: {
        tags: ['Purchase Orders'],
        security: [{ bearerAuth: [] }],
        params: UuidParam,
        body: VersionBody,
        response: {
          200: PurchaseOrderResponse,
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
      submitPurchaseOrder(app, request.ctx, request.params.id, request.body.version),
  );

  app.post(
    '/:id/cancel',
    {
      schema: {
        tags: ['Purchase Orders'],
        security: [{ bearerAuth: [] }],
        params: UuidParam,
        body: VersionBody,
        response: {
          200: PurchaseOrderResponse,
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
      cancelPurchaseOrder(app, request.ctx, request.params.id, request.body.version),
  );

  app.post(
    '/:id/receive',
    {
      schema: {
        tags: ['Purchase Orders'],
        security: [{ bearerAuth: [] }],
        params: UuidParam,
        body: ReceivePurchaseOrderBody,
        response: {
          200: PurchaseOrderResponse,
          400: ErrorResponse,
          401: ErrorResponse,
          403: ErrorResponse,
          404: ErrorResponse,
          409: ErrorResponse,
        },
        description:
          'Receives lines against the PO. Each line writes a RECEIPT to the ledger in the same transaction.',
      },
      preHandler: [app.authenticate, app.authorize('manager')],
    },
    async (request, reply) => {
      const result = await receivePurchaseOrder(
        app,
        request.ctx,
        request.params.id,
        request.body,
        idempotencyKeyOf(request),
      );
      return reply.status(200).send(result.body);
    },
  );
};

export default purchaseOrderRoutes;
