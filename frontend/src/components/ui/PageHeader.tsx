import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line-subtle pb-6">
      <div className="grid gap-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
        {description ? <p className="max-w-prose text-sm text-ink-subtle">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'grid justify-items-start gap-2 rounded-lg border border-line bg-surface p-6 shadow-1',
        className,
      )}
    >
      <p className="text-md font-semibold text-ink">{title}</p>
      {description ? <p className="max-w-prose text-sm text-ink-subtle">{description}</p> : null}
      {action}
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="grid max-w-prose gap-2">
      {eyebrow ? (
        <div className="inline-flex items-center gap-2 font-mono text-xs tracking-wider text-ink-subtle uppercase">
          <span className="size-1.5 rounded-full bg-success" />
          <span>{eyebrow}</span>
        </div>
      ) : null}
      <h2 className="text-3xl font-semibold tracking-tight text-ink">{title}</h2>
      {description ? <p className="text-md leading-relaxed text-ink-subtle">{description}</p> : null}
    </div>
  );
}
