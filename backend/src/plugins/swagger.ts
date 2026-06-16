import fp from 'fastify-plugin';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import type { FastifyInstance } from 'fastify';

export default fp(
  async (app: FastifyInstance) => {
    await app.register(swagger, {
      openapi: {
        openapi: '3.1.0',
        info: {
          title: 'Inventory Management API',
          description:
            'Stock is the sum of immutable ledger movements. Levels are a cached projection kept in the same transaction.',
          version: '1.0.0',
        },
        servers: [{ url: '/', description: 'Current host' }],
        components: {
          securitySchemes: {
            bearerAuth: {
              type: 'http',
              scheme: 'bearer',
              bearerFormat: 'JWT',
            },
          },
        },
        tags: [
          { name: 'Auth' },
          { name: 'Users' },
          { name: 'Catalog' },
          { name: 'Warehouses' },
          { name: 'Suppliers' },
          { name: 'Stock' },
          { name: 'Purchase Orders' },
          { name: 'Alerts' },
          { name: 'Audit' },
          { name: 'CSV' },
          { name: 'Health' },
        ],
      },
    });

    await app.register(swaggerUi, {
      routePrefix: '/docs',
      uiConfig: { docExpansion: 'list', deepLinking: true },
    });
  },
  { name: 'swagger' },
);
