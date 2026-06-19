import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { ErrorResponse } from '../../shared/schemas.js';
import { AuditLogListResponse, ListAuditLogsQuery } from './audit.schemas.js';
import { getAuditLogs } from './audit.service.js';

const auditRoutes: FastifyPluginAsyncTypebox = async (app) => {
  app.get(
    '/',
    {
      schema: {
        tags: ['Audit'],
        security: [{ bearerAuth: [] }],
        querystring: ListAuditLogsQuery,
        response: {
          200: AuditLogListResponse,
          400: ErrorResponse,
          401: ErrorResponse,
          403: ErrorResponse,
        },
      },
      preHandler: [app.authenticate, app.authorize('admin')],
    },
    async (request) => getAuditLogs(app, request.query),
  );
};

export default auditRoutes;
