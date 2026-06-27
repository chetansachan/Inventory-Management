import { Link } from '@tanstack/react-router';
import { ArrowRightIcon } from '@/components/ui/icons';

export function ClosingCta() {
  return (
    <section className="relative overflow-hidden border-t border-line bg-surface py-20 text-ink">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -bottom-24 h-96 bg-[radial-gradient(ellipse_at_bottom,rgba(255,255,255,0.05),transparent_70%)]"
      />

      <div className="mx-auto grid max-w-page gap-6 px-4 lg:px-10">
        <div className="inline-flex w-fit items-center gap-2 rounded-xl border border-line-strong bg-surface-muted px-3 py-1 text-xs text-ink-subtle">
          <span className="size-1.5 rounded-full bg-success" />
          <span>Interactive Environment Ready</span>
        </div>

        <h2 className="max-w-prose text-3xl font-semibold tracking-tight text-ink">
          Open the console and move some stock.
        </h2>

        <p className="max-w-prose text-lg text-ink-subtle">
          Seeded users cover each role. Every action you take writes a movement you can inspect in
          the ledger and the audit log.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link
            to="/console"
            className="inline-flex min-h-control items-center gap-2 rounded-sm bg-inverse px-5 text-md font-medium text-ink-inverse transition-colors hover:bg-inverse-hover active:scale-[0.98]"
          >
            Open the console
            <ArrowRightIcon />
          </Link>
          <Link
            to="/features"
            className="inline-flex min-h-control items-center gap-2 rounded-sm border border-line-strong bg-surface-muted px-5 text-md text-ink transition-colors hover:bg-accent"
          >
            Browse architectural features
          </Link>
        </div>
      </div>
    </section>
  );
}
