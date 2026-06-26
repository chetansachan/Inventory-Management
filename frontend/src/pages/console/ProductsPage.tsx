import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { useToast } from '@/components/ui/Toast';
import { AlertIcon } from '@/components/ui/icons';
import {
  useCategories,
  useCreateProduct,
  useCreateVariant,
  useProducts,
  useVariants,
} from '@/features/catalog/api';
import type { Product, Variant } from '@/lib/api/types';
import { hasAtLeast } from '@/lib/auth/roles';
import { useAuth } from '@/lib/auth/useAuth';
import { describeError } from '@/lib/errors';
import { formatMoney } from '@/lib/format';

export function ProductsPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const products = useProducts({ limit: 200 });
  const categories = useCategories();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [productOpen, setProductOpen] = useState(false);
  const [variantOpen, setVariantOpen] = useState(false);

  const selected = products.data?.items.find((product) => product.id === selectedId) ?? null;
  const variants = useVariants(selected?.id);

  const canManage = user ? hasAtLeast(user.role, 'manager') : false;

  useEffect(() => {
    if (!selectedId && products.data?.items[0]) setSelectedId(products.data.items[0].id);
  }, [products.data, selectedId]);

  const categoryNames = new Map(
    (categories.data?.items ?? []).map((category) => [category.id, category.name]),
  );

  const productColumns: Column<Product>[] = [
    {
      id: 'name',
      header: 'Product',
      cell: (row) => <span className="font-medium text-ink">{row.name}</span>,
    },
    {
      id: 'category',
      header: 'Category',
      cell: (row) => (row.categoryId ? categoryNames.get(row.categoryId) ?? '—' : '—'),
    },
    {
      id: 'status',
      header: 'Status',
      cell: (row) => (
        <Badge tone={row.active ? 'success' : 'neutral'}>{row.active ? 'Active' : 'Inactive'}</Badge>
      ),
    },
    {
      id: 'version',
      header: 'Version',
      align: 'right',
      cell: (row) => <span className="tabular font-mono text-xs text-ink-subtle">{row.version}</span>,
    },
    {
      id: 'actions',
      header: 'Variants',
      align: 'right',
      cell: (row) => (
        <Button
          size="sm"
          variant={row.id === selectedId ? 'secondary' : 'ghost'}
          onClick={() => setSelectedId(row.id)}
        >
          {row.id === selectedId ? 'Viewing' : 'View variants'}
        </Button>
      ),
    },
  ];

  const variantColumns: Column<Variant>[] = [
    {
      id: 'sku',
      header: 'SKU',
      cell: (row) => <span className="font-mono text-xs font-semibold text-ink">{row.sku}</span>,
    },
    {
      id: 'attributes',
      header: 'Attributes',
      cell: (row) => (
        <span className="font-mono text-xs text-ink-subtle">
          {Object.entries(row.attributes ?? {})
            .map(([key, value]) => `${key}: ${String(value)}`)
            .join(' · ') || '—'}
        </span>
      ),
    },
    {
      id: 'reorder',
      header: 'Reorder level',
      align: 'right',
      cell: (row) => <span className="tabular font-mono text-xs text-ink-subtle">{row.reorderLevel}</span>,
    },
    {
      id: 'cost',
      header: 'Unit cost',
      align: 'right',
      cell: (row) => <span className="tabular font-mono font-medium text-ink">{formatMoney(row.unitCostCents)}</span>,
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
        title="Products"
        description="Products and their variants. SKUs are unique; edits use optimistic version checks."
        actions={
          canManage ? (
            <Button size="sm" onClick={() => setProductOpen(true)}>
              New product
            </Button>
          ) : (
            <Badge tone="neutral">Read-only for staff</Badge>
          )
        }
      />

      <DataTable
        caption="Product catalog"
        columns={productColumns}
        rows={products.data?.items ?? []}
        getRowKey={(row) => row.id}
        isLoading={products.isLoading}
        error={products.isError ? describeError(products.error) : null}
        onRetry={() => void products.refetch()}
        emptyMessage="No products yet. Create the first product to start the catalog."
      />

      <section aria-labelledby="variants-heading" className="grid gap-3 pt-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="grid gap-1">
            <h2 id="variants-heading" className="text-lg font-semibold tracking-tight text-ink">
              {selected ? `Variants · ${selected.name}` : 'Variants'}
            </h2>
            <p className="text-xs text-ink-subtle">
              Choose a product above to inspect its variants.
            </p>
          </div>
          {canManage && selected ? (
            <Button size="sm" variant="secondary" onClick={() => setVariantOpen(true)}>
              New variant
            </Button>
          ) : null}
        </div>

        <DataTable
          caption="Variants for the selected product"
          columns={variantColumns}
          rows={variants.data?.items ?? []}
          getRowKey={(row) => row.id}
          isLoading={variants.isLoading}
          error={variants.isError ? describeError(variants.error) : null}
          onRetry={() => void variants.refetch()}
          emptyMessage={selected ? 'This product has no variants yet.' : 'Select a product first.'}
        />
      </section>

      {canManage ? (
        <>
          <CreateProductDialog
            open={productOpen}
            onOpenChange={setProductOpen}
            categories={categories.data?.items ?? []}
            onCreated={(product) => {
              setSelectedId(product.id);
              notify({ tone: 'success', title: 'Product created', message: product.name });
            }}
          />
          {selected ? (
            <CreateVariantDialog
              open={variantOpen}
              onOpenChange={setVariantOpen}
              productId={selected.id}
              onCreated={(variant) => {
                notify({ tone: 'success', title: 'Variant created', message: variant.sku });
              }}
            />
          ) : null}
        </>
      ) : null}
    </>
  );
}

function CreateProductDialog({
  open,
  onOpenChange,
  categories,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: { id: string; name: string }[];
  onCreated: (product: Product) => void;
}) {
  const create = useCreateProduct();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setDescription('');
    setCategoryId('');
    setError(null);
  }, [open]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      const product = await create.mutateAsync({
        name,
        ...(description ? { description } : {}),
        ...(categoryId ? { categoryId } : {}),
      });
      onCreated(product);
      onOpenChange(false);
    } catch (cause) {
      setError(describeError(cause));
    }
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="New product" description="Products group variants that share a catalog entry.">
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <Field id="product-name" label="Name" required>
          {(aria) => (
            <Input {...aria} id="product-name" value={name} onChange={(event) => setName(event.target.value)} required />
          )}
        </Field>

        <Field id="product-description" label="Description">
          {(aria) => (
            <Textarea
              {...aria}
              id="product-description"
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          )}
        </Field>

        <Field id="product-category" label="Category">
          {(aria) => (
            <Select
              {...aria}
              id="product-category"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
            >
              <option value="">No category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
          )}
        </Field>

        {error ? (
          <p role="alert" className="flex items-center gap-1.5 text-xs text-danger">
            <AlertIcon className="size-3.5" /> {error}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" loading={create.isPending}>Create product</Button>
        </div>
      </form>
    </Modal>
  );
}

function CreateVariantDialog({
  open,
  onOpenChange,
  productId,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productId: string;
  onCreated: (variant: Variant) => void;
}) {
  const create = useCreateVariant(productId);
  const [sku, setSku] = useState('');
  const [reorderLevel, setReorderLevel] = useState('0');
  const [unitCostCents, setUnitCostCents] = useState('0');
  const [attributes, setAttributes] = useState('{"size":"M"}');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSku('');
    setReorderLevel('0');
    setUnitCostCents('0');
    setAttributes('{"size":"M"}');
    setError(null);
  }, [open]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      let parsedAttributes: Record<string, unknown> = {};
      try {
        parsedAttributes = JSON.parse(attributes) as Record<string, unknown>;
      } catch {
        setError('Attributes must be valid JSON.');
        return;
      }

      const variant = await create.mutateAsync({
        sku,
        reorderLevel: Number(reorderLevel),
        unitCostCents: Number(unitCostCents),
        attributes: parsedAttributes,
      });
      onCreated(variant);
      onOpenChange(false);
    } catch (cause) {
      setError(describeError(cause));
    }
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="New variant" description="SKUs are unique across the whole catalog.">
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <Field id="variant-sku" label="SKU" required>
          {(aria) => (
            <Input {...aria} id="variant-sku" value={sku} onChange={(event) => setSku(event.target.value)} required />
          )}
        </Field>

        <Field id="variant-attributes" label="Attributes (JSON)" hint='Example: {"size":"M","color":"blue"}'>
          {(aria) => (
            <Input {...aria} id="variant-attributes" value={attributes} onChange={(event) => setAttributes(event.target.value)} />
          )}
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="variant-reorder" label="Reorder level" required>
            {(aria) => (
              <Input
                {...aria}
                id="variant-reorder"
                type="number"
                inputMode="numeric"
                min={0}
                value={reorderLevel}
                onChange={(event) => setReorderLevel(event.target.value)}
                required
              />
            )}
          </Field>

          <Field id="variant-cost" label="Unit cost (cents)" required>
            {(aria) => (
              <Input
                {...aria}
                id="variant-cost"
                type="number"
                inputMode="numeric"
                min={0}
                value={unitCostCents}
                onChange={(event) => setUnitCostCents(event.target.value)}
                required
              />
            )}
          </Field>
        </div>

        {error ? (
          <p role="alert" className="flex items-center gap-1.5 text-xs text-danger">
            <AlertIcon className="size-3.5" /> {error}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" loading={create.isPending}>Create variant</Button>
        </div>
      </form>
    </Modal>
  );
}
