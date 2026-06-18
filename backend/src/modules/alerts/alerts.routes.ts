import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { ErrorResponse, UuidParam } from '../../shared/schemas.js';
import { AlertListResponse, AlertResponse, ListAlertsQuery } from './alerts.schemas.js';
import { acknowledgeAlert, getAlerts } from './alerts.service.js';

const alertRoutes: FastifyPluginAsyncTypebox = async (app) => {
  app.get(
    '/',
    {
      schema: {
        tags: ['Alerts'],
        security: [{ bearerAuth: [] }],
        querystring: ListAlertsQuery,
        response: { 200: AlertListResponse, 401: ErrorResponse },
      },
      preHandler: [app.authenticate],
    },
    async (request) => getAlerts(app, request.query),
  );

  app.post(
    '/:id/acknowledge',
    {
      schema: {
        tags: ['Alerts'],
        security: [{ bearerAuth: [] }],
        params: UuidParam,
        response: {
          200: AlertResponse,
          401: ErrorResponse,
          403: ErrorResponse,
          404: ErrorResponse,
          409: ErrorResponse,
        },
      },
      preHandler: [app.authenticate, app.authorize('manager')],
    },
    async (request) => acknowledgeAlert(app, request.ctx, request.params.id),
  );
};

export default alertRoutes;
