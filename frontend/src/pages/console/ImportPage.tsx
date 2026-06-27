import { useRef, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Checkbox, Field, Select } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/PageHeader';
import { useToast } from '@/components/ui/Toast';
import { AlertIcon, DownloadIcon } from '@/components/ui/icons';
import { exportCsv, importCsv } from '@/features/csv/api';
import type { ImportReport } from '@/lib/api/types';
import { describeError } from '@/lib/errors';

export function ImportPage() {
  const { notify } = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<'products' | 'stock'>('products');
  const [dryRun, setDryRun] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setReport(null);

    if (!file) {
      setError('Choose a CSV file first.');
      return;
    }

    setPending(true);
    try {
      const result = await importCsv(kind, file, dryRun);
      setReport(result);
      notify({
        tone: result.errors.length > 0 ? 'danger' : 'success',
        title: result.dryRun ? 'Dry run complete' : 'Import complete',
        message:
          result.errors.length > 0
            ? `${result.errors.length} row error(s). Nothing was written.`
            : `${result.importedRows} row(s) imported.`,
      });
    } catch (cause) {
      setError(describeError(cause));
    } finally {
      setPending(false);
    }
  }

  async function onExport(exportKind: 'products' | 'stock' | 'movements') {
    try {
      await exportCsv(exportKind);
      notify({ tone: 'success', title: `Exported ${exportKind}.csv` });
    } catch (cause) {
      notify({ tone: 'danger', title: 'Export failed', message: describeError(cause) });
    }
  }

  return (
    <>
      <PageHeader
        title="Import & export"
        description="CSV imports validate every row, write all-or-nothing, and send opening stock through the ledger as receipts."
      />

      <section className="grid gap-4 rounded-lg border border-line bg-surface p-5 shadow-1 lg:max-w-prose">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-ink">Import dataset</h2>
          <p className="text-xs text-ink-subtle">Atomic batch import for catalog and ledger initialization</p>
        </div>

        <form onSubmit={onSubmit} className="grid gap-3.5" noValidate>
          <Field id="import-kind" label="What are you importing?" required>
            {(aria) => (
              <Select
                {...aria}
                id="import-kind"
                value={kind}
                onChange={(event) => setKind(event.target.value as 'products' | 'stock')}
              >
                <option value="products">Products and variants</option>
                <option value="stock">Opening stock</option>
              </Select>
            )}
          </Field>

          <div className="grid gap-1.5">
            <label htmlFor="import-file" className="text-xs font-medium tracking-wide text-ink">
              CSV file <span className="text-xs font-normal text-ink-subtle">(required)</span>
            </label>
            <input
              ref={fileInput}
              id="import-file"
              type="file"
              accept=".csv,text/csv"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className="min-h-control rounded-sm border border-line-strong bg-surface-muted px-3 py-1.5 text-xs text-ink file:mr-2 file:rounded-xs file:border-0 file:bg-accent file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-ink hover:border-line-strong"
            />
            <p className="text-xs text-ink-subtle">
              {kind === 'products'
                ? 'Expected headers: sku, product, category, attributes, barcode, unit_cost_cents, reorder_level'
                : 'Expected headers: sku, warehouse_code, quantity'}
            </p>
          </div>

          <Checkbox
            id="import-dry-run"
            label="Dry run: validate and roll back, writing nothing"
            checked={dryRun}
            onChange={(event) => setDryRun(event.target.checked)}
          />

          {error ? (
            <p role="alert" className="flex items-center gap-1.5 text-xs text-danger">
              <AlertIcon className="size-3.5" /> {error}
            </p>
          ) : null}

          <div className="pt-1">
            <Button type="submit" loading={pending}>
              {dryRun ? 'Validate CSV' : 'Import rows'}
            </Button>
          </div>
        </form>

        {report ? (
          <div className="grid gap-3 rounded-md border border-line-subtle bg-surface-muted p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={report.dryRun ? 'neutral' : 'success'}>
                {report.dryRun ? 'Dry run' : 'Committed'}
              </Badge>
              <p className="font-mono text-xs text-ink">
                {report.validRows} of {report.totalRows} rows valid · {report.importedRows} imported
              </p>
            </div>

            {report.errors.length > 0 ? (
              <div className="overflow-x-auto rounded-sm border border-line-subtle bg-surface">
                <table className="w-full border-collapse text-xs">
                  <caption className="sr-only">Import row errors</caption>
                  <thead>
                    <tr className="border-b border-line bg-surface-muted">
                      <th scope="col" className="px-3 py-2 text-left font-mono font-medium text-ink-subtle uppercase">
                        Row
                      </th>
                      <th scope="col" className="px-3 py-2 text-left font-mono font-medium text-ink-subtle uppercase">
                        Error
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.errors.map((rowError) => (
                      <tr key={`${rowError.row}-${rowError.message}`} className="border-b border-line-subtle last:border-b-0">
                        <td className="px-3 py-2 tabular font-mono text-ink-subtle">{rowError.row}</td>
                        <td className="px-3 py-2 text-danger">{rowError.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-success">✓ 0 validation errors encountered.</p>
            )}
          </div>
        ) : null}
      </section>

      <section className="grid gap-3 rounded-lg border border-line bg-surface p-5 shadow-1 lg:max-w-prose">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-ink">Export dataset</h2>
          <p className="text-xs text-ink-subtle">
            Exports stream directly from the database cursor to preserve flat memory usage.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          {(['products', 'stock', 'movements'] as const).map((exportKind) => (
            <Button
              key={exportKind}
              variant="secondary"
              size="sm"
              leadingIcon={<DownloadIcon className="size-3.5" />}
              onClick={() => void onExport(exportKind)}
            >
              Export {exportKind}.csv
            </Button>
          ))}
        </div>
      </section>
    </>
  );
}
