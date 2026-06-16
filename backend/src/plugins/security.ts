import fp from 'fastify-plugin';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import type { FastifyInstance } from 'fastify';
import { env } from '../config/env.js';

export default fp(
  async (app: FastifyInstance) => {
    await app.register(helmet, {
      // Swagger UI ships inline scripts; keep CSP off so /docs stays usable.
      contentSecurityPolicy: false,
    });

    await app.register(cors, {
      origin:
        env.CORS_ORIGIN === '*'
          ? true
          : env.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
      credentials: true,
      exposedHeaders: ['Retry-After'],
    });

    await app.register(rateLimit, {
      global: true,
      max: env.RATE_LIMIT_MAX,
      timeWindow: env.RATE_LIMIT_WINDOW,
      allowList: env.NODE_ENV === 'test' ? ['127.0.0.1', '::1'] : [],
    });
  },
  { name: 'security' },
);
