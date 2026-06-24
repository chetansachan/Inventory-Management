import type { ReactNode } from 'react';
import { Button } from './Button';
import { AlertIcon } from './icons';
import { cn } from '@/lib/cn';

export interface Column<T> {
  id: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  align?: 'left' | 'right';
}

interface DataTableProps<T> {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyMessage?: ReactNode;
}

export function DataTable<T>({
  caption,
  columns,
  rows,
  getRowKey,
  isLoading = false,
  error,
  onRetry,
  emptyMessage = 'No records for this filter.',
}: DataTableProps<T>) {
  const columnCount = columns.length;

  return (
    <div
      role="region"
      aria-label={caption}
      // Scrollable data regions must be keyboard reachable (WCAG 2.1.1).
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      className="overflow-x-auto rounded-lg border border-line bg-surface shadow-1 focus-visible:outline-2 focus-visible:outline-ring"
    >
      <table className="w-full border-collapse text-sm" aria-busy={isLoading || undefined}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line bg-surface-muted/60">
            {columns.map((column) => (
              <th
                key={column.id}
                scope="col"
                className={cn(
                  'sticky top-0 z-10 px-3.5 py-2.5 font-mono text-xs font-medium tracking-wider text-ink-subtle uppercase',
                  column.align === 'right' ? 'text-right' : 'text-left',
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {isLoading && rows.length === 0
            ? Array.from({ length: 5 }, (_, rowIndex) => (
                <tr key={`skeleton-${rowIndex}`} className="border-b border-line-subtle">
                  {columns.map((column) => (
                    <td key={column.id} className="px-3.5 py-3">
                      <span className="block h-2.5 w-full animate-pulse rounded-xs bg-accent" />
                    </td>
                  ))}
                </tr>
              ))
            : null}

          {error ? (
            <tr>
              <td colSpan={columnCount} className="px-4 py-6">
                <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-danger">
                  <AlertIcon className="size-4" />
                  <span>{error}</span>
                  {onRetry ? (
                    <Button size="sm" variant="secondary" onClick={onRetry}>
                      Retry
                    </Button>
                  ) : null}
                </div>
              </td>
            </tr>
          ) : null}

          {!error && !isLoading && rows.length === 0 ? (
            <tr>
              <td colSpan={columnCount} className="px-4 py-12 text-center text-sm text-ink-subtle">
                <p className="mx-auto max-w-prose">{emptyMessage}</p>
              </td>
            </tr>
          ) : null}

          {!error
            ? rows.map((row) => (
                <tr
                  key={getRowKey(row)}
                  className="border-b border-line-subtle transition-colors last:border-b-0 hover:bg-accent/40"
                >
                  {columns.map((column) => (
                    <td
                      key={column.id}
                      className={cn(
                        'px-3.5 py-2.5 align-middle text-ink',
                        column.align === 'right' ? 'tabular text-right' : 'text-left',
                      )}
                    >
                      {column.cell(row)}
                    </td>
                  ))}
                </tr>
              ))
            : null}
        </tbody>
      </table>
    </div>
  );
}
