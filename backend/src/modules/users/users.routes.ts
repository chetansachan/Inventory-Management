import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { ErrorResponse, UuidParam } from '../../shared/schemas.js';
import {
  CreateUserBody,
  ListUsersQuery,
  UpdateUserBody,
  UserListResponse,
  UserResponse,
} from './users.schemas.js';
import { createUser, getUser, getUsers, patchUser } from './users.service.js';

const usersRoutes: FastifyPluginAsyncTypebox = async (app) => {
  const adminOnly = { preHandler: [app.authenticate, app.authorize('admin')] };

  app.get(
    '/',
    {
      ...adminOnly,
      schema: {
        tags: ['Users'],
        security: [{ bearerAuth: [] }],
        querystring: ListUsersQuery,
        response: { 200: UserListResponse, 401: ErrorResponse, 403: ErrorResponse },
      },
    },
    async (request) => getUsers(app, request.query),
  );

  app.post(
    '/',
    {
      ...adminOnly,
      schema: {
        tags: ['Users'],
        security: [{ bearerAuth: [] }],
        body: CreateUserBody,
        response: {
          201: UserResponse,
          400: ErrorResponse,
          401: ErrorResponse,
          403: ErrorResponse,
          409: ErrorResponse,
        },
      },
    },
    async (request, reply) => {
      const user = await createUser(app, request.ctx, request.body);
      return reply.status(201).send(user);
    },
  );

  app.get(
    '/:id',
    {
      ...adminOnly,
      schema: {
        tags: ['Users'],
        security: [{ bearerAuth: [] }],
        params: UuidParam,
        response: { 200: UserResponse, 401: ErrorResponse, 403: ErrorResponse, 404: ErrorResponse },
      },
    },
    async (request) => getUser(app, request.params.id),
  );

  app.patch(
    '/:id',
    {
      ...adminOnly,
      schema: {
        tags: ['Users'],
        security: [{ bearerAuth: [] }],
        params: UuidParam,
        body: UpdateUserBody,
        response: {
          200: UserResponse,
          400: ErrorResponse,
          401: ErrorResponse,
          403: ErrorResponse,
          404: ErrorResponse,
          409: ErrorResponse,
        },
      },
    },
    async (request) => patchUser(app, request.ctx, request.params.id, request.body),
  );
};

export default usersRoutes;
