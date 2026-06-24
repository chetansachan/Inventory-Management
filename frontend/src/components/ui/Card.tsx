import type { ReactNode } from 'react';
import { CountUp } from '@/motion/CountUp';
import { cn } from '@/lib/cn';

interface CardProps {
  children: ReactNode;
  className?: string;
  padded?: boolean;
}

export function Card({ children, className, padded = true }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-lg border border-line bg-surface text-ink shadow-1 transition-all',
        padded && 'p-4',
        className,
      )}
    >
      {children}
    </div>
  );
}

interface StatTileProps {
  label: string;
  value: number;
  hint?: string;
  tone?: 'default' | 'warning' | 'danger';
  format?: (value: number) => string;
}

export function StatTile({ label, value, hint, tone = 'default', format }: StatTileProps) {
  return (
    <Card className="grid gap-2 hover:border-line-strong">
      <div className="flex items-center justify-between">
        <p className="font-mono text-xs font-semibold tracking-wider text-ink-subtle uppercase">
          {label}
        </p>
        <span
          className={cn(
            'size-1.5 rounded-full',
            tone === 'danger' && 'bg-danger',
            tone === 'warning' && 'bg-warning',
            tone === 'default' && 'bg-line-strong',
          )}
        />
      </div>
      <p
        className={cn(
          'tabular font-mono text-2xl font-semibold tracking-tight text-ink',
          tone === 'danger' && 'text-danger',
          tone === 'warning' && 'text-warning',
        )}
      >
        <span className="sr-only">{format ? format(value) : value}</span>
        <span aria-hidden="true">
          <CountUp value={value} format={format} />
        </span>
      </p>
      {hint ? <p className="text-xs text-ink-subtle">{hint}</p> : null}
    </Card>
  );
}
