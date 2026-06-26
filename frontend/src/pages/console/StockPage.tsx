import { useState } from 'react';
import { Badge, StockBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Field, Input, Select } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/PageHeader';
import { useAllVariants, useWarehouses } from '@/features/catalog/api';
import { useStockLevels } from '@/features/stock/api';
import { StockActionDialog, type StockMode } from '@/features/stock/components/StockActionDialog';
import type { StockLevel } from '@/lib/api/types';
import { hasAtLeast } from '@/lib/auth/roles';
import { useAuth } from '@/lib/auth/useAuth';
import { describeError } from '@/lib/errors';
import { formatDate, formatRelative } from '@/lib/format';

interface DialogState {
  mode: StockMode;
  variantId?: string;
  warehouseId?: string;
}

export function StockPage() {
  const { user } = useAuth();
  const levels = useStockLevels({ limit: 200 });
  const variants = useAllVariants();
  const warehouses = useWarehouses();

  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<DialogState | null>(null);

  const variantList = variants.data ?? [];
  const warehouseList = warehouses.data?.items ?? [];

  const rows = (levels.data?.items ?? []).filter((row) => {
    if (warehouseFilter && row.warehouseId !== warehouseFilter) return false;
    if (search && !row.sku.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const columns: Column<StockLevel>[] = [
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
      cell: (row) => <span className="tabular font-mono font-semibold text-ink">{row.quantity}</span>,
    },
    {
      id: 'reorder',
      header: 'Reorder level',
      align: 'right',
      cell: (row) => <span className="tabular font-mono text-xs text-ink-subtle">{row.reorderLevel}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      cell: (row) => <StockBadge quantity={row.quantity} reorderLevel={row.reorderLevel} />,
    },
    {
      id: 'updated',
      header: 'Updated',
      cell: (row) => (
        <time dateTime={row.updatedAt} title={formatDate(row.updatedAt)} className="text-xs text-ink-subtle">
          {formatRelative(row.updatedAt)}
        </time>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (row) => (
        <div className="flex justify-end gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              setDialog({ mode: 'receive', variantId: row.variantId, warehouseId: row.warehouseId })
            }
          >
            Receive
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              setDialog({ mode: 'ship', variantId: row.variantId, warehouseId: row.warehouseId })
            }
          >
            Ship
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Stock levels"
        description="The cached balance per variant and warehouse. Every change writes a movement in the same transaction."
        actions={
          <>
            <Button size="sm" onClick={() => setDialog({ mode: 'receive' })}>
              Receive stock
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setDialog({ mode: 'ship' })}>
              Ship stock
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setDialog({ mode: 'transfer' })}>
              Transfer
            </Button>
            {user && hasAtLeast(user.role, 'manager') ? (
              <Button size="sm" variant="ghost" onClick={() => setDialog({ mode: 'adjust' })}>
                Adjust
              </Button>
            ) : null}
          </>
        }
      />

      <section aria-label="Filters" className="grid gap-3 sm:grid-cols-2 lg:max-w-prose">
        <Field id="stock-filter-warehouse" label="Warehouse">
          {(aria) => (
            <Select
              {...aria}
              id="stock-filter-warehouse"
              value={warehouseFilter}
              onChange={(event) => setWarehouseFilter(event.target.value)}
            >
              <option value="">All warehouses</option>
              {warehouseList.map((warehouse) => (
                <option key={warehouse.id} value={warehouse.id}>
                  {warehouse.code} · {warehouse.name}
                </option>
              ))}
            </Select>
          )}
        </Field>

        <Field id="stock-filter-sku" label="Search SKU">
          {(aria) => (
            <Input
              {...aria}
              id="stock-filter-sku"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Filter by SKU…"
            />
          )}
        </Field>
      </section>

      {variantList.length === 0 && !variants.isLoading ? (
        <div className="rounded-lg border border-line bg-surface p-5 text-sm text-ink-subtle">
          No variants found. Create a product and variant in the catalog first.
        </div>
      ) : null}

      <DataTable
        caption="Stock levels by variant and warehouse"
        columns={columns}
        rows={rows}
        getRowKey={(row) => `${row.variantId}:${row.warehouseId}`}
        isLoading={levels.isLoading}
        error={levels.isError ? describeError(levels.error) : null}
        onRetry={() => void levels.refetch()}
        emptyMessage="No stock levels for this filter. Receive stock to create one."
      />

      {rows.some((row) => row.quantity < row.reorderLevel) ? (
        <div className="flex items-center gap-2 rounded-lg border border-warning/30 bg-surface p-3.5 text-xs text-warning">
          <Badge tone="warning">Attention</Badge>
          <span>One or more tracked rows are currently below reorder levels. Check open alerts.</span>
        </div>
      ) : null}

      {dialog ? (
        <StockActionDialog
          mode={dialog.mode}
          open
          onOpenChange={(open) => {
            if (!open) setDialog(null);
          }}
          variants={variantList}
          warehouses={warehouseList}
          presetVariantId={dialog.variantId}
          presetWarehouseId={dialog.warehouseId}
        />
      ) : null}
    </>
  );
}
