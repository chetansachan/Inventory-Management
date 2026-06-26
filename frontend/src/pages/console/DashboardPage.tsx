import { Link } from '@tanstack/react-router';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatTile } from '@/components/ui/Card';
import { useAlerts, useAcknowledgeAlert } from '@/features/insights/api';
import { useStockLevels, useMovements } from '@/features/stock/api';
import { useAllVariants, useWarehouses } from '@/features/catalog/api';
import type { Movement } from '@/lib/api/types';
import { formatDate, formatDelta, formatRelative } from '@/lib/format';
import { useAuth } from '@/lib/auth/useAuth';
import { hasAtLeast } from '@/lib/auth/roles';
import { useToast } from '@/components/ui/Toast';
import { describeError } from '@/lib/errors';

const MOVEMENT_TONES: Record<Movement['type'], 'success' | 'danger' | 'neutral' | 'warning'> = {
  RECEIPT: 'success',
  TRANSFER_IN: 'success',
  SHIPMENT: 'danger',
  TRANSFER_OUT: 'warning',
  ADJUSTMENT: 'neutral',
};

export function DashboardPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const levels = useStockLevels({ limit: 200 });
  const alerts = useAlerts('open');
  const movements = useMovements({ limit: 8 });
  const variants = useAllVariants();
  const warehouses = useWarehouses();
  const acknowledge = useAcknowledgeAlert();

  const variantsById = new Map((variants.data ?? []).map((variant) => [variant.id, variant]));
  const warehousesById = new Map(
    (warehouses.data?.items ?? []).map((warehouse) => [warehouse.id, warehouse]),
  );

  const rows = levels.data?.items ?? [];
  const unitsOnHand = rows.reduce((total, row) => total + row.quantity, 0);
  const lowStock = rows.filter((row) => row.quantity < row.reorderLevel);

  async function onAcknowledge(id: string) {
    try {
      await acknowledge.mutateAsync(id);
      notify({ tone: 'success', title: 'Alert acknowledged', message: 'The alert is no longer open.' });
    } catch (error) {
      notify({ tone: 'danger', title: 'Could not acknowledge', message: describeError(error) });
    }
  }

  const movementColumns: Column<Movement>[] = [
    {
      id: 'when',
      header: 'When',
      cell: (row) => (
        <time dateTime={row.createdAt} title={formatDate(row.createdAt)} className="text-ink-subtle">
          {formatRelative(row.createdAt)}
        </time>
      ),
    },
    {
      id: 'type',
      header: 'Type',
      cell: (row) => <Badge tone={MOVEMENT_TONES[row.type]}>{row.type}</Badge>,
    },
    {
      id: 'sku',
      header: 'Variant',
      cell: (row) => (
        <span className="font-mono text-xs font-semibold text-ink">
          {variantsById.get(row.variantId)?.sku ?? row.variantId.slice(0, 8)}
        </span>
      ),
    },
    {
      id: 'warehouse',
      header: 'Warehouse',
      cell: (row) => warehousesById.get(row.warehouseId)?.code ?? row.warehouseId.slice(0, 8),
    },
    {
      id: 'delta',
      header: 'Delta',
      align: 'right',
      cell: (row) => (
        <span className={`font-mono font-medium ${row.quantityDelta < 0 ? 'text-danger' : 'text-success'}`}>
          {formatDelta(row.quantityDelta)}
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Current levels, today's signals, and the movements that produced them."
        actions={
          <>
            <Link
              to="/console/stock"
              className="inline-flex min-h-control items-center rounded-sm border border-line-strong bg-surface px-3.5 text-sm text-ink transition-colors hover:bg-accent"
            >
              Open stock levels
            </Link>
            <Link
              to="/console/movements"
              className="inline-flex min-h-control items-center rounded-sm bg-inverse px-3.5 text-sm font-medium text-ink-inverse transition-colors hover:bg-inverse-hover"
            >
              View ledger
            </Link>
          </>
        }
      />

      <section aria-label="Key figures" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label="Stock rows"
          value={levels.data?.total ?? 0}
          hint="Variant and warehouse pairs tracked"
        />
        <StatTile label="Units on hand" value={unitsOnHand} hint="Sum of cached levels" />
        <StatTile
          label="Open alerts"
          value={alerts.data?.total ?? 0}
          tone={alerts.data && alerts.data.total > 0 ? 'warning' : 'default'}
          hint="Below variant reorder points"
        />
        <StatTile
          label="Low-stock rows"
          value={lowStock.length}
          tone={lowStock.length > 0 ? 'warning' : 'default'}
          hint="In tracked stock records"
        />
      </section>

      <section aria-labelledby="latest-movements" className="grid gap-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="latest-movements" className="text-lg font-semibold tracking-tight text-ink">
              Latest movements
            </h2>
            <p className="text-xs text-ink-subtle">Most recent entries appended to the immutable ledger</p>
          </div>
          <Link to="/console/movements" className="text-xs text-ink-subtle hover:text-ink hover:underline">
            Open full ledger →
          </Link>
        </div>

        <DataTable
          caption="Latest stock movements"
          columns={movementColumns}
          rows={movements.data?.items ?? []}
          getRowKey={(row) => row.id}
          isLoading={movements.isLoading}
          error={movements.isError ? describeError(movements.error) : null}
          onRetry={() => void movements.refetch()}
          emptyMessage="No movements yet. Receive stock to create the first ledger entry."
        />
      </section>

      <section aria-labelledby="open-alerts" className="grid gap-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="open-alerts" className="text-lg font-semibold tracking-tight text-ink">
              Open alerts
            </h2>
            <p className="text-xs text-ink-subtle">Active reorder triggers requiring operational attention</p>
          </div>
          <Link to="/console/alerts" className="text-xs text-ink-subtle hover:text-ink hover:underline">
            All alerts →
          </Link>
        </div>

        {alerts.isLoading ? (
          <p className="text-sm text-ink-subtle">Loading alerts…</p>
        ) : alerts.isError ? (
          <p role="alert" className="text-sm text-danger">
            {describeError(alerts.error)}
          </p>
        ) : (alerts.data?.items.length ?? 0) === 0 ? (
          <div className="rounded-lg border border-line bg-surface p-5 text-sm text-ink-subtle">
            <span className="text-success font-medium">All clear.</span> All variants are currently above their reorder level.
          </div>
        ) : (
          <ul className="grid gap-2">
            {alerts.data?.items.map((alert) => (
              <li
                key={alert.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-4 transition-colors hover:border-line-strong"
              >
                <div className="grid gap-1">
                  <p className="font-mono text-sm font-semibold text-ink">
                    {alert.sku} · {alert.warehouseCode}
                  </p>
                  <p className="text-xs text-ink-subtle">
                    {alert.quantityAtTrigger} on hand against a reorder level of {alert.threshold}.
                  </p>
                </div>
                {user && hasAtLeast(user.role, 'manager') ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void onAcknowledge(alert.id)}
                    loading={acknowledge.isPending}
                  >
                    Acknowledge
                  </Button>
                ) : (
                  <Badge tone="warning">Needs attention</Badge>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
