import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Field, Input } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { useAuditLogsInfinite } from '@/features/insights/api';
import type { AuditLog } from '@/lib/api/types';
import { describeError } from '@/lib/errors';
import { formatDate, humanizeAction } from '@/lib/format';

export function AuditPage() {
  const [entityType, setEntityType] = useState('');
  const [action, setAction] = useState('');

  const audit = useAuditLogsInfinite({
    limit: 50,
    ...(entityType ? { entityType } : {}),
    ...(action ? { action } : {}),
  });

  const rows = audit.data?.pages.flatMap((page) => page.items) ?? [];

  const columns: Column<AuditLog>[] = [
    {
      id: 'when',
      header: 'When',
      cell: (row) => <span className="text-xs text-ink-subtle">{formatDate(row.createdAt)}</span>,
    },
    {
      id: 'action',
      header: 'Action',
      cell: (row) => <Badge tone="neutral">{humanizeAction(row.action)}</Badge>,
    },
    {
      id: 'entity',
      header: 'Entity',
      cell: (row) => (
        <span className="font-mono text-xs">
          <span className="font-semibold text-ink">{row.entityType}</span>
          <span className="text-ink-subtle"> · {row.entityId.slice(0, 8)}</span>
        </span>
      ),
    },
    {
      id: 'actor',
      header: 'Actor',
      cell: (row) => (
        <span className="font-mono text-xs text-ink-subtle">{row.actorId ? row.actorId.slice(0, 8) : 'system'}</span>
      ),
    },
    {
      id: 'request',
      header: 'Request ID',
      cell: (row) => (
        <span className="font-mono text-xs text-ink-subtle">{row.requestId ? row.requestId.slice(0, 12) : '—'}</span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Audit log"
        description="Catalog and stock changes with actor, request id and before/after snapshots. Written in the same transaction as the change."
      />

      <section aria-label="Filters" className="grid gap-3 sm:grid-cols-2 lg:max-w-prose">
        <Field id="audit-entity" label="Entity type">
          {(aria) => (
            <Input
              {...aria}
              id="audit-entity"
              value={entityType}
              onChange={(event) => setEntityType(event.target.value)}
              placeholder="e.g. purchase_order"
            />
          )}
        </Field>

        <Field id="audit-action" label="Action">
          {(aria) => (
            <Input
              {...aria}
              id="audit-action"
              value={action}
              onChange={(event) => setAction(event.target.value)}
              placeholder="e.g. stock.ship"
            />
          )}
        </Field>
      </section>

      <DataTable
        caption="Audit log entries"
        columns={columns}
        rows={rows}
        getRowKey={(row) => row.id}
        isLoading={audit.isLoading}
        error={audit.isError ? describeError(audit.error) : null}
        onRetry={() => void audit.refetch()}
        emptyMessage="No audit entries for this filter."
      />

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <p className="font-mono text-xs text-ink-subtle">{rows.length} entries loaded</p>
        {audit.hasNextPage ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void audit.fetchNextPage()}
            loading={audit.isFetchingNextPage}
          >
            Load more audit logs
          </Button>
        ) : null}
      </div>
    </>
  );
}
