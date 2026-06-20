import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';

const HealthResponse = Type.Object({
  status: Type.String(),
  uptime: Type.Number(),
});

const ReadyResponse = Type.Object({
  status: Type.String(),
  checks: Type.Object({ database: Type.String() }),
});

const healthRoutes: FastifyPluginAsyncTypebox = async (app) => {
  app.get(
    '/health',
    {
      schema: {
        tags: ['Health'],
        response: { 200: HealthResponse },
      },
    },
    async () => ({ status: 'ok', uptime: Number(process.uptime().toFixed(3)) }),
  );

  app.get(
    '/ready',
    {
      schema: {
        tags: ['Health'],
        response: { 200: ReadyResponse, 503: ReadyResponse },
      },
    },
    async (_request, reply) => {
      try {
        await app.pingDb();
        return { status: 'ready', checks: { database: 'up' } };
      } catch {
        return reply.status(503).send({ status: 'not_ready', checks: { database: 'down' } });
      }
    },
  );
};

export default healthRoutes;
