import { useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Field, Select } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/PageHeader';
import { useToast } from '@/components/ui/Toast';
import { useAcknowledgeAlert, useAlerts } from '@/features/insights/api';
import type { Alert } from '@/lib/api/types';
import { hasAtLeast } from '@/lib/auth/roles';
import { useAuth } from '@/lib/auth/useAuth';
import { describeError } from '@/lib/errors';
import { formatDate } from '@/lib/format';

type AlertFilter = 'open' | 'acknowledged' | 'resolved' | '';

const TONES: Record<Alert['status'], 'warning' | 'neutral' | 'success'> = {
  open: 'warning',
  acknowledged: 'neutral',
  resolved: 'success',
};

export function AlertsPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [status, setStatus] = useState<AlertFilter>('open');
  const alerts = useAlerts(status || undefined);
  const acknowledge = useAcknowledgeAlert();

  const canAcknowledge = user ? hasAtLeast(user.role, 'manager') : false;

  async function onAcknowledge(id: string) {
    try {
      await acknowledge.mutateAsync(id);
      notify({ tone: 'success', title: 'Alert acknowledged' });
    } catch (error) {
      notify({ tone: 'danger', title: 'Could not acknowledge', message: describeError(error) });
    }
  }

  const columns: Column<Alert>[] = [
    {
      id: 'sku',
      header: 'SKU',
      cell: (row) => <span className="font-mono text-xs font-semibold text-ink">{row.sku}</span>,
    },
    {
      id: 'warehouse',
      header: 'Warehouse',
      cell: (row) => row.warehouseCode,
    },
    {
      id: 'quantity',
      header: 'On hand',
      align: 'right',
      cell: (row) => <span className="tabular font-mono font-medium text-danger">{row.quantityAtTrigger}</span>,
    },
    {
      id: 'threshold',
      header: 'Reorder level',
      align: 'right',
      cell: (row) => <span className="tabular font-mono text-xs text-ink-subtle">{row.threshold}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      cell: (row) => <Badge tone={TONES[row.status]}>{row.status}</Badge>,
    },
    {
      id: 'created',
      header: 'Raised',
      cell: (row) => <span className="text-xs text-ink-subtle">{formatDate(row.createdAt)}</span>,
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (row) =>
        row.status === 'open' && canAcknowledge ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void onAcknowledge(row.id)}
            loading={acknowledge.isPending}
          >
            Acknowledge
          </Button>
        ) : (
          <span className="text-xs text-ink-subtle">—</span>
        ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Low-stock alerts"
        description="Raised in the same transaction as the movement that dropped the level below its reorder point. Alerts resolve automatically when stock recovers."
      />

      <section aria-label="Filters" className="lg:max-w-prose">
        <Field id="alert-status" label="Status">
          {(aria) => (
            <Select
              {...aria}
              id="alert-status"
              value={status}
              onChange={(event) => setStatus(event.target.value as AlertFilter)}
            >
              <option value="">All statuses</option>
              <option value="open">Open</option>
              <option value="acknowledged">Acknowledged</option>
              <option value="resolved">Resolved</option>
            </Select>
          )}
        </Field>
      </section>

      <DataTable
        caption="Low-stock alerts"
        columns={columns}
        rows={alerts.data?.items ?? []}
        getRowKey={(row) => row.id}
        isLoading={alerts.isLoading}
        error={alerts.isError ? describeError(alerts.error) : null}
        onRetry={() => void alerts.refetch()}
        emptyMessage="No alerts for this filter. Every variant is above its reorder level."
      />
    </>
  );
}
