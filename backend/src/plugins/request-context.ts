import fp from 'fastify-plugin';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Role } from '../shared/roles.js';

export interface RequestContext {
  actorId: string | null;
  role: Role | null;
  requestId: string;
  ip: string | null;
}

declare module 'fastify' {
  interface FastifyRequest {
    ctx: RequestContext;
  }
}

export default fp(
  async (app: FastifyInstance) => {
    app.decorateRequest('ctx', {
      getter(this: FastifyRequest): RequestContext {
        return {
          actorId: this.user?.sub ?? null,
          role: this.user?.role ?? null,
          requestId: this.id,
          ip: this.ip ?? null,
        };
      },
    });
  },
  { name: 'request-context' },
);
