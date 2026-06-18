import type { JsonObject } from '../../db/types.js';
import { beforeCursor, decodeCursor, nextCursorOf, type DbOrTrx } from '../../shared/pagination.js';
import { toIso } from '../../shared/serialization.js';
import type { AuditLogResponse } from './audit.schemas.js';

interface AuditRow {
  id: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  before: JsonObject | null;
  after: JsonObject | null;
  requestId: string | null;
  ip: string | null;
  createdAt: Date;
}

const toAuditResponse = (row: AuditRow): AuditLogResponse => ({
  id: row.id,
  actorId: row.actorId,
  action: row.action,
  entityType: row.entityType,
  entityId: row.entityId,
  before: row.before,
  after: row.after,
  requestId: row.requestId,
  ip: row.ip,
  createdAt: toIso(row.createdAt),
});

export async function listAuditLogs(
  db: DbOrTrx,
  filters: {
    limit: number;
    entityType?: string;
    entityId?: string;
    actorId?: string;
    action?: string;
    from?: string;
    to?: string;
    after?: string;
  },
) {
  let query = db.selectFrom('auditLogs').selectAll();
  if (filters.entityType) query = query.where('entityType', '=', filters.entityType);
  if (filters.entityId) query = query.where('entityId', '=', filters.entityId);
  if (filters.actorId) query = query.where('actorId', '=', filters.actorId);
  if (filters.action) query = query.where('action', '=', filters.action);
  if (filters.from) query = query.where('createdAt', '>=', new Date(filters.from));
  if (filters.to) query = query.where('createdAt', '<=', new Date(filters.to));
  if (filters.after) query = query.where(beforeCursor(decodeCursor(filters.after)));

  const rows = await query
    .orderBy('createdAt', 'desc')
    .orderBy('id', 'desc')
    .limit(filters.limit + 1)
    .execute();

  const nextCursor = nextCursorOf(rows, filters.limit);
  return { items: rows.slice(0, filters.limit).map(toAuditResponse), nextCursor };
}
