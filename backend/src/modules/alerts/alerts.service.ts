import type { FastifyInstance } from 'fastify';
import { ConflictError, NotFoundError } from '../../shared/errors.js';
import { writeAudit } from '../../shared/audit.js';
import type { RequestContext } from '../../plugins/request-context.js';
import {
  acknowledgeAlertRow,
  findAlertById,
  findAlertResponseById,
  listAlerts,
} from './alerts.repository.js';
import type { ListAlertsQuery } from './alerts.schemas.js';

export async function getAlerts(app: FastifyInstance, query: ListAlertsQuery) {
  const limit = query.limit ?? 50;
  const offset = query.offset ?? 0;
  const { items, total } = await listAlerts(app.db, {
    limit,
    offset,
    ...(query.status === undefined ? {} : { status: query.status }),
    ...(query.variantId === undefined ? {} : { variantId: query.variantId }),
    ...(query.warehouseId === undefined ? {} : { warehouseId: query.warehouseId }),
  });
  return { items, total, limit, offset };
}

export async function acknowledgeAlert(
  app: FastifyInstance,
  ctx: RequestContext,
  id: string,
) {
  return app.withTransaction(async (trx) => {
    if (!ctx.actorId) throw new NotFoundError('User');

    const updated = await acknowledgeAlertRow(trx, id, ctx.actorId);
    if (!updated) {
      const existing = await findAlertById(trx, id);
      if (!existing) throw new NotFoundError('Alert', id);
      throw new ConflictError('ALERT_NOT_OPEN', `Alert is already ${existing.status}`, {
        status: existing.status,
      });
    }

    await writeAudit(trx, ctx, {
      action: 'alert.acknowledge',
      entityType: 'low_stock_alert',
      entityId: id,
      after: { status: updated.status, acknowledgedBy: updated.acknowledgedBy },
    });

    const alert = await findAlertResponseById(trx, id);
    if (!alert) throw new NotFoundError('Alert', id);
    return alert;
  });
}
