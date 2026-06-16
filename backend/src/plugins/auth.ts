import fp from 'fastify-plugin';
import jwt from '@fastify/jwt';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { env } from '../config/env.js';
import { ForbiddenError, UnauthorizedError } from '../shared/errors.js';
import { hasAtLeast, isRole, type Role } from '../shared/roles.js';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: Role;
  type: 'access';
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: AccessTokenPayload;
    user: AccessTokenPayload;
  }
}

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    authorize: (required: Role) => (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

export default fp(
  async (app: FastifyInstance) => {
    await app.register(jwt, {
      secret: env.JWT_SECRET,
      sign: { expiresIn: env.ACCESS_TOKEN_TTL },
    });

    app.decorate('authenticate', async (request: FastifyRequest) => {
      try {
        await request.jwtVerify();
      } catch {
        throw new UnauthorizedError();
      }
      if (request.user?.type !== 'access') throw new UnauthorizedError('Invalid token type');
      if (!isRole(request.user.role)) throw new UnauthorizedError('Invalid token role');
    });

    app.decorate(
      'authorize',
      (required: Role) => async (request: FastifyRequest) => {
        if (!request.user) throw new UnauthorizedError();
        if (!hasAtLeast(request.user.role, required)) {
          throw new ForbiddenError(`Requires ${required} role or higher`);
        }
      },
    );
  },
  { name: 'auth' },
);
