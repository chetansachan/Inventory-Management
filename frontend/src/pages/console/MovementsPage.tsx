import { useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Field, Select } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/PageHeader';
import { useAllVariants, useWarehouses } from '@/features/catalog/api';
import { useMovementsInfinite } from '@/features/stock/api';
import type { Movement } from '@/lib/api/types';
import { describeError } from '@/lib/errors';
import { formatDate, formatDelta, formatRelative } from '@/lib/format';

const TONES: Record<Movement['type'], 'success' | 'danger' | 'neutral' | 'warning'> = {
  RECEIPT: 'success',
  TRANSFER_IN: 'success',
  SHIPMENT: 'danger',
  TRANSFER_OUT: 'warning',
  ADJUSTMENT: 'neutral',
};

const TYPES: Movement['type'][] = [
  'RECEIPT',
  'SHIPMENT',
  'TRANSFER_OUT',
  'TRANSFER_IN',
  'ADJUSTMENT',
];

export function MovementsPage() {
  const [type, setType] = useState<Movement['type'] | ''>('');
  const variants = useAllVariants();
  const warehouses = useWarehouses();

  const movements = useMovementsInfinite({
    limit: 50,
    ...(type ? { type } : {}),
  });

  const variantsById = new Map((variants.data ?? []).map((variant) => [variant.id, variant]));
  const warehousesById = new Map(
    (warehouses.data?.items ?? []).map((warehouse) => [warehouse.id, warehouse]),
  );

  const rows = movements.data?.pages.flatMap((page) => page.items) ?? [];

  const columns: Column<Movement>[] = [
    {
      id: 'when',
      header: 'When',
      cell: (row) => (
        <time dateTime={row.createdAt} title={formatDate(row.createdAt)} className="text-xs text-ink-subtle">
          {formatDate(row.createdAt)}
        </time>
      ),
    },
    {
      id: 'type',
      header: 'Type',
      cell: (row) => <Badge tone={TONES[row.type]}>{row.type}</Badge>,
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
    {
      id: 'reference',
      header: 'Reference',
      cell: (row) => (
        <span className="font-mono text-xs text-ink-subtle">
          {row.referenceType
            ? `${row.referenceType} · ${row.referenceId?.slice(0, 8) ?? ''}`
            : row.transferId
              ? `transfer · ${row.transferId.slice(0, 8)}`
              : '—'}
        </span>
      ),
    },
    {
      id: 'reason',
      header: 'Reason',
      cell: (row) => <span className="text-xs text-ink-subtle">{row.reason ?? '—'}</span>,
    },
  ];

  return (
    <>
      <PageHeader
        title="Movements"
        description="The append-only ledger. Rows can be added, never edited or deleted. Pagination uses a keyset cursor, not offsets."
      />

      <section aria-label="Filters" className="lg:max-w-prose">
        <Field id="movement-type" label="Movement type">
          {(aria) => (
            <Select
              {...aria}
              id="movement-type"
              value={type}
              onChange={(event) => setType(event.target.value as Movement['type'] | '')}
            >
              <option value="">All movement types</option>
              {TYPES.map((movementType) => (
                <option key={movementType} value={movementType}>
                  {movementType}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </section>

      <DataTable
        caption="Stock movement ledger"
        columns={columns}
        rows={rows}
        getRowKey={(row) => row.id}
        isLoading={movements.isLoading}
        error={movements.isError ? describeError(movements.error) : null}
        onRetry={() => void movements.refetch()}
        emptyMessage="No movements for this filter. Clear the filter or receive stock."
      />

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <p className="font-mono text-xs text-ink-subtle">
          {rows.length} movement{rows.length === 1 ? '' : 's'} loaded
          {rows[0] ? ` · latest ${formatRelative(rows[0].createdAt)}` : ''}
        </p>
        {movements.hasNextPage ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void movements.fetchNextPage()}
            loading={movements.isFetchingNextPage}
          >
            Load more movements
          </Button>
        ) : rows.length > 0 ? (
          <p className="font-mono text-xs text-ink-subtle">End of the ledger.</p>
        ) : null}
      </div>
    </>
  );
}
