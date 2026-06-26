import { useEffect, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { useToast } from '@/components/ui/Toast';
import { AlertIcon, PlusIcon } from '@/components/ui/icons';
import { useAllVariants, useSuppliers, useWarehouses } from '@/features/catalog/api';
import {
  useCancelPurchaseOrder,
  useCreatePurchaseOrder,
  usePurchaseOrders,
  useReceivePurchaseOrder,
  useSubmitPurchaseOrder,
} from '@/features/orders/api';
import type { PurchaseOrder, PurchaseOrderLine } from '@/lib/api/types';
import { hasAtLeast } from '@/lib/auth/roles';
import { useAuth } from '@/lib/auth/useAuth';
import { describeError } from '@/lib/errors';
import { formatDate, formatMoney } from '@/lib/format';

const STATUS_TONES: Record<
  PurchaseOrder['status'],
  'neutral' | 'success' | 'warning' | 'danger'
> = {
  draft: 'neutral',
  submitted: 'warning',
  partially_received: 'warning',
  received: 'success',
  cancelled: 'danger',
};

interface LineDraft {
  variantId: string;
  quantity: string;
  unitCostCents: string;
}

const emptyLine = (): LineDraft => ({ variantId: '', quantity: '1', unitCostCents: '0' });

export function OrdersPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [status, setStatus] = useState<PurchaseOrder['status'] | ''>('');
  const [createOpen, setCreateOpen] = useState(false);
  const [receiving, setReceiving] = useState<PurchaseOrder | null>(null);

  const orders = usePurchaseOrders({ limit: 100, ...(status ? { status } : {}) });
  const variants = useAllVariants();
  const suppliers = useSuppliers();
  const warehouses = useWarehouses();
  const submit = useSubmitPurchaseOrder();
  const cancel = useCancelPurchaseOrder();
  const receive = useReceivePurchaseOrder();

  const canManage = user ? hasAtLeast(user.role, 'manager') : false;

  const variantsById = new Map((variants.data ?? []).map((variant) => [variant.id, variant]));

  async function onSubmitOrder(id: string, version: number) {
    try {
      await submit.mutateAsync({ id, version });
      notify({ tone: 'success', title: 'Purchase order submitted', message: 'It can now be received.' });
    } catch (cause) {
      notify({ tone: 'danger', title: 'Could not submit', message: describeError(cause) });
    }
  }

  async function onCancelOrder(id: string, version: number) {
    try {
      await cancel.mutateAsync({ id, version });
      notify({ tone: 'success', title: 'Purchase order cancelled' });
    } catch (cause) {
      notify({ tone: 'danger', title: 'Could not cancel', message: describeError(cause) });
    }
  }

  const columns: Column<PurchaseOrder>[] = [
    {
      id: 'created',
      header: 'Created',
      cell: (row) => <span className="text-xs text-ink-subtle">{formatDate(row.createdAt)}</span>,
    },
    {
      id: 'supplier',
      header: 'Supplier',
      cell: (row) => <span className="font-medium text-ink">{row.supplierName}</span>,
    },
    {
      id: 'warehouse',
      header: 'Warehouse',
      cell: (row) => row.warehouseCode,
    },
    {
      id: 'lines',
      header: 'Lines',
      align: 'right',
      cell: (row) => <span className="tabular font-mono text-xs">{row.lines.length}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      cell: (row) => <Badge tone={STATUS_TONES[row.status]}>{row.status.replace('_', ' ')}</Badge>,
    },
    {
      id: 'version',
      header: 'Version',
      align: 'right',
      cell: (row) => <span className="tabular font-mono text-xs text-ink-subtle">{row.version}</span>,
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (row) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          {row.status === 'draft' ? (
            <Button size="sm" variant="secondary" onClick={() => void onSubmitOrder(row.id, row.version)}>
              Submit
            </Button>
          ) : null}
          {row.status === 'submitted' || row.status === 'partially_received' ? (
            <Button size="sm" variant="secondary" onClick={() => setReceiving(row)}>
              Receive
            </Button>
          ) : null}
          {['draft', 'submitted', 'partially_received'].includes(row.status) ? (
            <Button size="sm" variant="ghost" onClick={() => void onCancelOrder(row.id, row.version)}>
              Cancel
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Purchase orders"
        description="Draft, submit, then receive against the ledger. Over-receipt is rejected by both the guard and a CHECK constraint."
        actions={
          canManage ? (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              New purchase order
            </Button>
          ) : (
            <Badge tone="neutral">Read-only for staff</Badge>
          )
        }
      />

      <section aria-label="Filters" className="lg:max-w-prose">
        <Field id="order-status" label="Status">
          {(aria) => (
            <Select
              {...aria}
              id="order-status"
              value={status}
              onChange={(event) => setStatus(event.target.value as PurchaseOrder['status'] | '')}
            >
              <option value="">All statuses</option>
              {Object.keys(STATUS_TONES).map((value) => (
                <option key={value} value={value}>
                  {value.replace('_', ' ')}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </section>

      <DataTable
        caption="Purchase orders"
        columns={columns}
        rows={orders.data?.items ?? []}
        getRowKey={(row) => row.id}
        isLoading={orders.isLoading}
        error={orders.isError ? describeError(orders.error) : null}
        onRetry={() => void orders.refetch()}
        emptyMessage="No purchase orders for this filter."
      />

      {canManage ? (
        <>
          <CreateOrderDialog
            open={createOpen}
            onOpenChange={setCreateOpen}
            suppliers={suppliers.data?.items ?? []}
            warehouses={warehouses.data?.items ?? []}
            variants={variants.data ?? []}
            onCreated={() => notify({ tone: 'success', title: 'Purchase order created' })}
          />

          {receiving ? (
            <ReceiveOrderDialog
              order={receiving}
              variantsById={variantsById}
              open
              onOpenChange={(open) => {
                if (!open) setReceiving(null);
              }}
              onReceived={() => {
                notify({ tone: 'success', title: 'Receipt recorded', message: 'Ledger updated.' });
                setReceiving(null);
              }}
              receiveMutation={receive}
              describeError={describeError}
            />
          ) : null}
        </>
      ) : null}
    </>
  );
}

function CreateOrderDialog({
  open,
  onOpenChange,
  suppliers,
  warehouses,
  variants,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  suppliers: { id: string; name: string }[];
  warehouses: { id: string; code: string }[];
  variants: { id: string; sku: string }[];
  onCreated: () => void;
}) {
  const create = useCreatePurchaseOrder();
  const [supplierId, setSupplierId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [expectedAt, setExpectedAt] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([emptyLine()]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSupplierId(suppliers[0]?.id ?? '');
    setWarehouseId(warehouses[0]?.id ?? '');
    setExpectedAt('');
    setNotes('');
    setLines([emptyLine()]);
    setError(null);
  }, [open, suppliers, warehouses]);

  const totalCents = useMemo(
    () =>
      lines.reduce((sum, line) => sum + Number(line.quantity || 0) * Number(line.unitCostCents || 0), 0),
    [lines],
  );

  function updateLine(index: number, patch: Partial<LineDraft>) {
    setLines((current) =>
      current.map((line, lineIndex) => (lineIndex === index ? { ...line, ...patch } : line)),
    );
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    try {
      await create.mutateAsync({
        supplierId,
        warehouseId,
        ...(notes ? { notes } : {}),
        ...(expectedAt ? { expectedAt: new Date(`${expectedAt}T00:00:00Z`).toISOString() } : {}),
        lines: lines.map((line) => ({
          variantId: line.variantId,
          quantity: Number(line.quantity),
          unitCostCents: Number(line.unitCostCents),
        })),
      });
      onCreated();
      onOpenChange(false);
    } catch (cause) {
      setError(describeError(cause));
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="New purchase order"
      description="Orders start as drafts. Submit them before receiving stock."
    >
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="order-supplier" label="Supplier" required>
            {(aria) => (
              <Select {...aria} id="order-supplier" value={supplierId} onChange={(event) => setSupplierId(event.target.value)} required>
                <option value="">Choose a supplier</option>
                {suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <Field id="order-warehouse" label="Warehouse" required>
            {(aria) => (
              <Select {...aria} id="order-warehouse" value={warehouseId} onChange={(event) => setWarehouseId(event.target.value)} required>
                <option value="">Choose a warehouse</option>
                {warehouses.map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.id}>
                    {warehouse.code}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>

        <Field id="order-expected" label="Expected date">
          {(aria) => (
            <Input {...aria} id="order-expected" type="date" value={expectedAt} onChange={(event) => setExpectedAt(event.target.value)} />
          )}
        </Field>

        <Field id="order-notes" label="Notes">
          {(aria) => (
            <Textarea {...aria} id="order-notes" rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
          )}
        </Field>

        <fieldset className="grid gap-3 rounded-lg border border-line-subtle p-3">
          <legend className="px-1 text-xs font-semibold uppercase text-ink-subtle">Order lines</legend>
          {lines.map((line, index) => (
            <div key={index} className="grid gap-2 rounded-sm border border-line bg-surface-muted p-3 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end">
              <Field id={`order-line-variant-${index}`} label="Variant" required>
                {(aria) => (
                  <Select
                    {...aria}
                    id={`order-line-variant-${index}`}
                    value={line.variantId}
                    onChange={(event) => updateLine(index, { variantId: event.target.value })}
                    required
                  >
                    <option value="">Choose a variant</option>
                    {variants.map((variant) => (
                      <option key={variant.id} value={variant.id}>
                        {variant.sku}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>

              <Field id={`order-line-qty-${index}`} label="Qty" required>
                {(aria) => (
                  <Input
                    {...aria}
                    id={`order-line-qty-${index}`}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={line.quantity}
                    onChange={(event) => updateLine(index, { quantity: event.target.value })}
                    className="w-24"
                    required
                  />
                )}
              </Field>

              <Field id={`order-line-cost-${index}`} label="Unit cost (cents)" required>
                {(aria) => (
                  <Input
                    {...aria}
                    id={`order-line-cost-${index}`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={line.unitCostCents}
                    onChange={(event) => updateLine(index, { unitCostCents: event.target.value })}
                    className="w-32"
                    required
                  />
                )}
              </Field>

              <Button
                variant="ghost"
                size="sm"
                disabled={lines.length === 1}
                onClick={() => setLines((current) => current.filter((_, lineIndex) => lineIndex !== index))}
              >
                Remove
              </Button>
            </div>
          ))}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setLines((current) => [...current, emptyLine()])}
              leadingIcon={<PlusIcon />}
            >
              Add line
            </Button>
            <p className="font-mono text-sm">
              Total <span className="font-semibold text-ink">{formatMoney(totalCents)}</span>
            </p>
          </div>
        </fieldset>

        {error ? (
          <p role="alert" className="flex items-center gap-1.5 text-xs text-danger">
            <AlertIcon className="size-3.5" /> {error}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" loading={create.isPending}>Create draft</Button>
        </div>
      </form>
    </Modal>
  );
}

function ReceiveOrderDialog({
  order,
  variantsById,
  open,
  onOpenChange,
  onReceived,
  receiveMutation,
  describeError: describe,
}: {
  order: PurchaseOrder;
  variantsById: Map<string, { sku: string }>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReceived: () => void;
  receiveMutation: ReturnType<typeof useReceivePurchaseOrder>;
  describeError: (error: unknown) => string;
}) {
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const next: Record<string, string> = {};
    for (const line of order.lines) {
      next[line.id] = String(line.quantityOrdered - line.quantityReceived);
    }
    setQuantities(next);
    setError(null);
  }, [open, order]);

  const linesToReceive = order.lines.filter((line) => Number(quantities[line.id] ?? 0) > 0);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      await receiveMutation.mutateAsync({
        id: order.id,
        body: {
          lines: linesToReceive.map((line) => ({
            lineId: line.id,
            quantity: Number(quantities[line.id]),
          })),
        },
      });
      onReceived();
      onOpenChange(false);
    } catch (cause) {
      setError(describe(cause));
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Receive purchase order"
      description="Each line writes a RECEIPT movement and increments the stock level in one transaction."
    >
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <ul className="grid gap-2">
          {order.lines.map((line: PurchaseOrderLine) => {
            const remaining = line.quantityOrdered - line.quantityReceived;
            return (
              <li key={line.id} className="grid gap-2 rounded-sm border border-line bg-surface-muted p-3 sm:grid-cols-[1fr_auto] sm:items-end">
                <div className="grid gap-0.5">
                  <p className="font-mono text-xs font-semibold text-ink">{variantsById.get(line.variantId)?.sku ?? line.variantId}</p>
                  <p className="text-xs text-ink-subtle">
                    Ordered {line.quantityOrdered} · received {line.quantityReceived} · remaining {remaining}
                  </p>
                </div>
                <Field id={`receive-${line.id}`} label="Receive now">
                  {(aria) => (
                    <Input
                      {...aria}
                      id={`receive-${line.id}`}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={remaining}
                      value={quantities[line.id] ?? '0'}
                      onChange={(event) =>
                        setQuantities((current) => ({ ...current, [line.id]: event.target.value }))
                      }
                      className="w-28"
                      disabled={remaining === 0}
                    />
                  )}
                </Field>
              </li>
            );
          })}
        </ul>

        {error ? (
          <p role="alert" className="flex items-center gap-1.5 text-xs text-danger">
            <AlertIcon className="size-3.5" /> {error}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            type="submit"
            loading={receiveMutation.isPending}
            disabled={linesToReceive.length === 0}
          >
            Receive {linesToReceive.length} line{linesToReceive.length === 1 ? '' : 's'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
