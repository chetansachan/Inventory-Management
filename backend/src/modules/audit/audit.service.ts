import type { FastifyInstance } from 'fastify';
import { listAuditLogs } from './audit.repository.js';
import type { ListAuditLogsQuery } from './audit.schemas.js';

export async function getAuditLogs(app: FastifyInstance, query: ListAuditLogsQuery) {
  return listAuditLogs(app.db, {
    limit: query.limit ?? 50,
    ...(query.entityType === undefined ? {} : { entityType: query.entityType }),
    ...(query.entityId === undefined ? {} : { entityId: query.entityId }),
    ...(query.actorId === undefined ? {} : { actorId: query.actorId }),
    ...(query.action === undefined ? {} : { action: query.action }),
    ...(query.from === undefined ? {} : { from: query.from }),
    ...(query.to === undefined ? {} : { to: query.to }),
    ...(query.after === undefined ? {} : { after: query.after }),
  });
}
