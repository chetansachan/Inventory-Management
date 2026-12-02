import { randomUUID } from 'node:crypto';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import sensible from '@fastify/sensible';
import underPressure from '@fastify/under-pressure';
import multipart from '@fastify/multipart';
import { env } from './config/env.js';
import dbPlugin from './plugins/db.js';
import authPlugin from './plugins/auth.js';
import requestContextPlugin from './plugins/request-context.js';
import errorHandlerPlugin from './plugins/error-handler.js';
import securityPlugin from './plugins/security.js';
import healthRoutes from './modules/health/health.routes.js';
import authRoutes from './modules/auth/auth.routes.js';
import usersRoutes from './modules/users/users.routes.js';
import productRoutes from './modules/products/products.routes.js';
import variantRoutes from './modules/products/variants.routes.js';
import categoryRoutes from './modules/products/categories.routes.js';
import warehouseRoutes from './modules/warehouses/warehouses.routes.js';
import supplierRoutes from './modules/suppliers/suppliers.routes.js';
import stockRoutes from './modules/stock/stock.routes.js';
import purchaseOrderRoutes from './modules/purchase-orders/purchase-orders.routes.js';
import alertRoutes from './modules/alerts/alerts.routes.js';
import auditRoutes from './modules/audit/audit.routes.js';
import csvRoutes from './modules/csv/csv.routes.js';

export interface BuildAppOptions extends FastifyServerOptions {
  /** Skip Swagger when running in constrained environments. */
  docs?: boolean;
}

export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const { docs = true, ...fastifyOptions } = options;

  const app = Fastify({
    trustProxy: true,
    bodyLimit: env.BODY_LIMIT_BYTES,
    genReqId: () => randomUUID(),
    logger: {
      level: env.LOG_LEVEL,
      redact: {
        paths: [
          'req.headers.authorization',
          'req.headers["idempotency-key"]',
          'req.body.password',
          'req.body.refreshToken',
        ],
        censor: '[redacted]',
      },
    },
    ...fastifyOptions,
  }).withTypeProvider<TypeBoxTypeProvider>();

  await app.register(sensible);
  await app.register(securityPlugin);
  await app.register(dbPlugin);
  await app.register(authPlugin);
  await app.register(requestContextPlugin);
  await app.register(errorHandlerPlugin);

  // Docs are lazy-loaded so serverless deployments without /docs never load
  // @fastify/swagger-ui, which pulls in @fastify/static (CJS) and its ESM-only
  // content-disposition dependency — a combination that crashes on Vercel.
  if (docs) {
    const { default: swaggerPlugin } = await import('./plugins/swagger.js');
    await app.register(swaggerPlugin);
  }

  // Backpressure sampling is only meaningful for long-lived, warmed-up servers.
  // On Vercel every invocation may start on a cold instance where the plugin's
  // DB health check competes with module loading and can blow past avvio's
  // plugin timeout (AVV_ERR_PLUGIN_EXEC_TIMEOUT), failing the request with a
  // 500 before it ever reaches a handler. /ready is the serverless equivalent.
  if (!process.env.VERCEL) {
    await app.register(underPressure, {
      healthCheck: async () => {
        await app.pingDb();
        return { database: 'up' };
      },
      healthCheckInterval: 5_000,
      exposeStatusRoute: false,
    });
  }

  await app.register(multipart, {
    limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 10 },
  });

  await app.register(healthRoutes);
  await app.register(authRoutes, { prefix: '/api/v1/auth' });
  await app.register(usersRoutes, { prefix: '/api/v1/users' });
  await app.register(productRoutes, { prefix: '/api/v1/products' });
  await app.register(variantRoutes, { prefix: '/api/v1/variants' });
  await app.register(categoryRoutes, { prefix: '/api/v1/categories' });
  await app.register(warehouseRoutes, { prefix: '/api/v1/warehouses' });
  await app.register(supplierRoutes, { prefix: '/api/v1/suppliers' });
  await app.register(stockRoutes, { prefix: '/api/v1/stock' });
  await app.register(purchaseOrderRoutes, { prefix: '/api/v1/purchase-orders' });
  await app.register(alertRoutes, { prefix: '/api/v1/alerts' });
  await app.register(auditRoutes, { prefix: '/api/v1/audit-logs' });
  await app.register(csvRoutes, { prefix: '/api/v1' });

  return app;
}
