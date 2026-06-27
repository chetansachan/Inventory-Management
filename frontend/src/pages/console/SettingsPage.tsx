import { useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Field, Input } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { useToast } from '@/components/ui/Toast';
import { AlertIcon } from '@/components/ui/icons';
import {
  useCreateSupplier,
  useCreateWarehouse,
  useSuppliers,
  useWarehouses,
} from '@/features/catalog/api';
import type { Supplier, Warehouse } from '@/lib/api/types';
import { hasAtLeast } from '@/lib/auth/roles';
import { useAuth } from '@/lib/auth/useAuth';
import { describeError } from '@/lib/errors';

export function SettingsPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const warehouses = useWarehouses();
  const suppliers = useSuppliers();
  const [warehouseOpen, setWarehouseOpen] = useState(false);
  const [supplierOpen, setSupplierOpen] = useState(false);

  const canManage = user ? hasAtLeast(user.role, 'manager') : false;

  const warehouseColumns: Column<Warehouse>[] = [
    { id: 'code', header: 'Code', cell: (row) => <span className="font-mono text-xs font-semibold text-ink">{row.code}</span> },
    { id: 'name', header: 'Name', cell: (row) => <span className="font-medium text-ink">{row.name}</span> },
    {
      id: 'address',
      header: 'Address',
      cell: (row) => <span className="text-xs text-ink-subtle">{row.address ?? '—'}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      cell: (row) => (
        <Badge tone={row.active ? 'success' : 'neutral'}>{row.active ? 'Active' : 'Inactive'}</Badge>
      ),
    },
  ];

  const supplierColumns: Column<Supplier>[] = [
    { id: 'name', header: 'Name', cell: (row) => <span className="font-medium text-ink">{row.name}</span> },
    {
      id: 'email',
      header: 'Email',
      cell: (row) => <span className="font-mono text-xs text-ink-subtle">{row.email ?? '—'}</span>,
    },
    {
      id: 'phone',
      header: 'Phone',
      cell: (row) => <span className="text-xs text-ink-subtle">{row.phone ?? '—'}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      cell: (row) => (
        <Badge tone={row.active ? 'success' : 'neutral'}>{row.active ? 'Active' : 'Inactive'}</Badge>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Warehouses & suppliers"
        description="Locations and vendors referenced by stock movements and purchase orders."
        actions={
          canManage ? (
            <>
              <Button size="sm" variant="secondary" onClick={() => setWarehouseOpen(true)}>
                New warehouse
              </Button>
              <Button size="sm" onClick={() => setSupplierOpen(true)}>
                New supplier
              </Button>
            </>
          ) : (
            <Badge tone="neutral">Read-only for staff</Badge>
          )
        }
      />

      <section aria-labelledby="warehouses-heading" className="grid gap-3">
        <h2 id="warehouses-heading" className="text-lg font-semibold tracking-tight text-ink">
          Warehouses
        </h2>
        <DataTable
          caption="Warehouses"
          columns={warehouseColumns}
          rows={warehouses.data?.items ?? []}
          getRowKey={(row) => row.id}
          isLoading={warehouses.isLoading}
          error={warehouses.isError ? describeError(warehouses.error) : null}
          onRetry={() => void warehouses.refetch()}
          emptyMessage="No warehouses yet."
        />
      </section>

      <section aria-labelledby="suppliers-heading" className="grid gap-3 pt-4">
        <h2 id="suppliers-heading" className="text-lg font-semibold tracking-tight text-ink">
          Suppliers
        </h2>
        <DataTable
          caption="Suppliers"
          columns={supplierColumns}
          rows={suppliers.data?.items ?? []}
          getRowKey={(row) => row.id}
          isLoading={suppliers.isLoading}
          error={suppliers.isError ? describeError(suppliers.error) : null}
          onRetry={() => void suppliers.refetch()}
          emptyMessage="No suppliers yet."
        />
      </section>

      {canManage ? (
        <>
          <CreateWarehouseDialog
            open={warehouseOpen}
            onOpenChange={setWarehouseOpen}
            onCreated={() => notify({ tone: 'success', title: 'Warehouse created' })}
          />
          <CreateSupplierDialog
            open={supplierOpen}
            onOpenChange={setSupplierOpen}
            onCreated={() => notify({ tone: 'success', title: 'Supplier created' })}
          />
        </>
      ) : null}
    </>
  );
}

function CreateWarehouseDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}) {
  const create = useCreateWarehouse();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      await create.mutateAsync({ code, name, ...(address ? { address } : {}) });
      onCreated();
      onOpenChange(false);
    } catch (cause) {
      setError(describeError(cause));
    }
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="New warehouse" description="Codes are unique and used across the ledger.">
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <Field id="warehouse-code" label="Code" required>
          {(aria) => <Input {...aria} id="warehouse-code" value={code} onChange={(event) => setCode(event.target.value)} placeholder="e.g. WH-NORTH" required />}
        </Field>
        <Field id="warehouse-name" label="Name" required>
          {(aria) => <Input {...aria} id="warehouse-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. North Distribution Hub" required />}
        </Field>
        <Field id="warehouse-address" label="Address">
          {(aria) => <Input {...aria} id="warehouse-address" value={address} onChange={(event) => setAddress(event.target.value)} placeholder="e.g. 100 Logistics Blvd" />}
        </Field>
        {error ? (
          <p role="alert" className="flex items-center gap-1.5 text-xs text-danger">
            <AlertIcon className="size-3.5" /> {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" loading={create.isPending}>Create warehouse</Button>
        </div>
      </form>
    </Modal>
  );
}

function CreateSupplierDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}) {
  const create = useCreateSupplier();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      await create.mutateAsync({
        name,
        ...(email ? { email } : {}),
        ...(phone ? { phone } : {}),
      });
      onCreated();
      onOpenChange(false);
    } catch (cause) {
      setError(describeError(cause));
    }
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="New supplier" description="Suppliers are referenced by purchase orders.">
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <Field id="supplier-name" label="Name" required>
          {(aria) => <Input {...aria} id="supplier-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Acme Industrial" required />}
        </Field>
        <Field id="supplier-email" label="Email">
          {(aria) => <Input {...aria} id="supplier-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="orders@acme.com" />}
        </Field>
        <Field id="supplier-phone" label="Phone">
          {(aria) => <Input {...aria} id="supplier-phone" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+1-555-0199" />}
        </Field>
        {error ? (
          <p role="alert" className="flex items-center gap-1.5 text-xs text-danger">
            <AlertIcon className="size-3.5" /> {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" loading={create.isPending}>Create supplier</Button>
        </div>
      </form>
    </Modal>
  );
}
