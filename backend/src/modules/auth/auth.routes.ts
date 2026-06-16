import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { env } from '../../config/env.js';
import { ErrorResponse, MessageResponse } from '../../shared/schemas.js';
import { UserResponse } from '../users/users.schemas.js';
import { LoginBody, RefreshBody, TokenPairResponse } from './auth.schemas.js';
import { getMe, login, logout, refreshTokens } from './auth.service.js';

const authRoutes: FastifyPluginAsyncTypebox = async (app) => {
  app.post(
    '/login',
    {
      schema: {
        tags: ['Auth'],
        body: LoginBody,
        response: {
          200: TokenPairResponse,
          400: ErrorResponse,
          401: ErrorResponse,
          429: ErrorResponse,
        },
      },
      config: {
        rateLimit: { max: env.NODE_ENV === 'test' ? 10_000 : 10, timeWindow: '1 minute' },
      },
    },
    async (request) =>
      login(app, {
        email: request.body.email,
        password: request.body.password,
        ip: request.ip ?? null,
        userAgent: request.headers['user-agent'] ?? null,
      }),
  );

  app.post(
    '/refresh',
    {
      schema: {
        tags: ['Auth'],
        body: RefreshBody,
        response: { 200: TokenPairResponse, 400: ErrorResponse, 401: ErrorResponse },
      },
    },
    async (request) =>
      refreshTokens(app, {
        refreshToken: request.body.refreshToken,
        ip: request.ip ?? null,
        userAgent: request.headers['user-agent'] ?? null,
      }),
  );

  app.post(
    '/logout',
    {
      schema: {
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        body: RefreshBody,
        response: { 200: MessageResponse, 401: ErrorResponse },
      },
      preHandler: [app.authenticate],
    },
    async (request) => {
      await logout(app, request.body.refreshToken);
      return { message: 'Logged out' };
    },
  );

  app.get(
    '/me',
    {
      schema: {
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        response: { 200: UserResponse, 401: ErrorResponse },
      },
      preHandler: [app.authenticate],
    },
    async (request) => getMe(app, request.user.sub),
  );
};

export default authRoutes;
