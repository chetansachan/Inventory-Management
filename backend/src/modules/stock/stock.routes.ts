import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import type { FastifyRequest } from 'fastify';
import { ErrorResponse } from '../../shared/schemas.js';
import {
  AdjustBody,
  ListLevelsQuery,
  ListMovementsQuery,
  MovementListResponse,
  ReceiveBody,
  ShipBody,
  StockLevelListResponse,
  StockMutationResponse,
  TransferBody,
} from './stock.schemas.js';
import { adjust, getLevels, getMovements, receive, ship, transfer } from './stock.service.js';

function idempotencyKeyOf(request: FastifyRequest): string | undefined {
  const header = request.headers['idempotency-key'];
  const value = Array.isArray(header) ? header[0] : header;
  return value && value.length > 0 ? value : undefined;
}

const mutationResponses = {
  201: StockMutationResponse,
  400: ErrorResponse,
  401: ErrorResponse,
  403: ErrorResponse,
  404: ErrorResponse,
  409: ErrorResponse,
};

const stockRoutes: FastifyPluginAsyncTypebox = async (app) => {
  app.get(
    '/',
    {
      schema: {
        tags: ['Stock'],
        security: [{ bearerAuth: [] }],
        querystring: ListLevelsQuery,
        response: { 200: StockLevelListResponse, 401: ErrorResponse },
      },
      preHandler: [app.authenticate],
    },
    async (request) => getLevels(app, request.query),
  );

  app.get(
    '/movements',
    {
      schema: {
        tags: ['Stock'],
        security: [{ bearerAuth: [] }],
        querystring: ListMovementsQuery,
        response: { 200: MovementListResponse, 400: ErrorResponse, 401: ErrorResponse },
      },
      preHandler: [app.authenticate],
    },
    async (request) => getMovements(app, request.query),
  );

  app.post(
    '/receive',
    {
      schema: {
        tags: ['Stock'],
        security: [{ bearerAuth: [] }],
        body: ReceiveBody,
        response: mutationResponses,
        description:
          'Appends a RECEIPT movement and adds to the cached level in the same transaction.',
      },
      preHandler: [app.authenticate, app.authorize('staff')],
    },
    async (request, reply) => {
      const result = await receive(app, request.ctx, request.body, idempotencyKeyOf(request));
      return reply.status(201).send(result.body);
    },
  );

  app.post(
    '/ship',
    {
      schema: {
        tags: ['Stock'],
        security: [{ bearerAuth: [] }],
        body: ShipBody,
        response: mutationResponses,
        description:
          'Atomic conditional decrement: the quantity guard is re-checked after competing transactions commit.',
      },
      preHandler: [app.authenticate, app.authorize('staff')],
    },
    async (request, reply) => {
      const result = await ship(app, request.ctx, request.body, idempotencyKeyOf(request));
      return reply.status(201).send(result.body);
    },
  );

  app.post(
    '/transfer',
    {
      schema: {
        tags: ['Stock'],
        security: [{ bearerAuth: [] }],
        body: TransferBody,
        response: mutationResponses,
        description:
          'Writes a paired TRANSFER_OUT / TRANSFER_IN under one transfer id, locking warehouses in a fixed order.',
      },
      preHandler: [app.authenticate, app.authorize('staff')],
    },
    async (request, reply) => {
      const result = await transfer(app, request.ctx, request.body, idempotencyKeyOf(request));
      return reply.status(201).send(result.body);
    },
  );

  app.post(
    '/adjust',
    {
      schema: {
        tags: ['Stock'],
        security: [{ bearerAuth: [] }],
        body: AdjustBody,
        response: mutationResponses,
        description: 'Stock count / damage correction. Requires a reason. Manager or higher.',
      },
      preHandler: [app.authenticate, app.authorize('manager')],
    },
    async (request, reply) => {
      const result = await adjust(app, request.ctx, request.body, idempotencyKeyOf(request));
      return reply.status(201).send(result.body);
    },
  );
};

export default stockRoutes;
