import type { RequestContext } from '../plugins/request-context.js';
import type { DbOrTrx } from './pagination.js';
import type { JsonObject } from '../db/types.js';

export interface AuditEntry {
  action: string;
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
}

/**
 * Written inside the caller's transaction: the audit row and the change it
 * describes either both commit or neither does.
 */
export async function writeAudit(
  db: DbOrTrx,
  ctx: RequestContext,
  entry: AuditEntry,
): Promise<void> {
  await db
    .insertInto('auditLogs')
    .values({
      actorId: ctx.actorId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      before: (entry.before ?? null) as JsonObject | null,
      after: (entry.after ?? null) as JsonObject | null,
      requestId: ctx.requestId,
      ip: ctx.ip,
    })
    .execute();
}
