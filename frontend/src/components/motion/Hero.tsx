import { useRef } from 'react';
import { Link } from '@tanstack/react-router';
import { gsap, useGSAP } from '@/motion/gsap';
import { motion } from '@/motion/tokens';
import { useReducedMotion } from '@/motion/useReducedMotion';
import { ArrowRightIcon, BoxIcon } from '@/components/ui/icons';

const HEADLINE = 'Stock you can trace, down to every movement.';

const PREVIEW_ROWS = [
  { label: 'RECEIPT', detail: 'Pallet inbound → WH-MAIN', delta: '+10', tone: 'success' },
  { label: 'SHIPMENT', detail: 'Order 1042 dispatch', delta: '−4', tone: 'danger' },
  { label: 'TRANSFER_OUT', detail: 'WH-MAIN → WH-EAST', delta: '−2', tone: 'warning' },
  { label: 'TRANSFER_IN', detail: 'WH-EAST receive', delta: '+2', tone: 'success' },
];

export function Hero() {
  const scope = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useGSAP(
    () => {
      const words = gsap.utils.toArray<HTMLElement>('[data-hero-word]', scope.current);
      const rows = gsap.utils.toArray<HTMLElement>('[data-preview-row]', scope.current);
      const badge = scope.current?.querySelector<HTMLElement>('[data-hero-badge]');
      const ctas = scope.current?.querySelector<HTMLElement>('[data-hero-ctas]');
      const card = cardRef.current;

      if (reduced) {
        gsap.set([...words, ...rows], { opacity: 1, y: 0, x: 0 });
        if (badge) gsap.set(badge, { opacity: 1, y: 0 });
        if (ctas) gsap.set(ctas, { opacity: 1, y: 0 });
        if (card) gsap.set(card, { opacity: 1, y: 0, scale: 1 });
        return;
      }

      const timeline = gsap.timeline({ defaults: { ease: motion.ease.emphasized } });

      if (badge) {
        timeline.fromTo(badge, { opacity: 0, y: -10 }, { opacity: 1, y: 0, duration: motion.fast });
      }

      timeline.fromTo(
        words,
        { opacity: 0, y: 16 },
        { opacity: 1, y: 0, duration: motion.fast, stagger: 0.035 },
        '-=0.1',
      );

      if (ctas) {
        timeline.fromTo(
          ctas,
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: motion.fast },
          '-=0.15',
        );
      }

      if (card) {
        timeline.fromTo(
          card,
          { opacity: 0, y: 20, scale: 0.98 },
          { opacity: 1, y: 0, scale: 1, duration: motion.normal },
          0.2,
        );
      }

      timeline.fromTo(
        rows,
        { opacity: 0, x: 14 },
        { opacity: 1, x: 0, duration: motion.fast, stagger: 0.06 },
        0.35,
      );
    },
    { scope, dependencies: [reduced] },
  );

  return (
    <section
      ref={scope}
      className="relative overflow-hidden border-b border-line bg-page py-16 lg:py-24"
    >
      {/* Subtle radial ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-24 h-96 bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.06),transparent_70%)]"
      />

      <div className="mx-auto grid max-w-page gap-12 px-4 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:px-10">
        <div className="grid gap-6">
          <div
            data-hero-badge
            className="inline-flex w-fit items-center gap-2 rounded-xl border border-line-strong bg-surface px-3 py-1 text-xs text-ink-subtle"
          >
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-success" />
            </span>
            <span className="font-mono uppercase tracking-wider text-ink">Usage</span>
            <span className="text-line-strong">/</span>
            <span>Ledger-native stock engine</span>
          </div>

          <h1 className="max-w-prose text-3xl font-semibold tracking-tight text-ink" aria-label={HEADLINE}>
            {HEADLINE.split(' ').map((word, index) => (
              <span key={`${word}-${index}`} className="inline-block" data-hero-word>
                {word}
                {index < HEADLINE.split(' ').length - 1 ? '\u00A0' : ''}
              </span>
            ))}
          </h1>

          <p className="max-w-prose text-lg text-ink-subtle">
            Quantities are derived from immutable movements, not overwritten by hand. Concurrency,
            audit and low-stock alerts fall out of the same design.
          </p>

          <div data-hero-ctas="true" className="flex flex-wrap items-center gap-3">
            <Link
              to="/console"
              className="inline-flex min-h-control items-center gap-2 rounded-sm bg-inverse px-5 text-md font-medium text-ink-inverse transition-all hover:bg-inverse-hover active:scale-[0.98]"
            >
              Open the console
              <ArrowRightIcon />
            </Link>
            <Link
              to="/ledger"
              className="inline-flex min-h-control items-center gap-2 rounded-sm border border-line-strong bg-surface px-5 text-md text-ink transition-colors hover:bg-accent"
            >
              How the ledger works
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-ink-subtle">
            <span className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-ink-subtle" />
              Zero race conditions
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-ink-subtle" />
              Database CHECK invariants
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-ink-subtle" />
              WCAG 2.2 AA compliant
            </span>
          </div>
        </div>

        {/* High-tech Ledger Terminal Card */}
        <div
          ref={cardRef}
          className="relative rounded-lg border border-line bg-surface p-5 shadow-1 transition-all"
        >
          <div className="mb-4 flex items-center justify-between border-b border-line-subtle pb-3">
            <div className="flex items-center gap-2">
              <div className="grid size-7 place-items-center rounded-xs border border-line bg-surface-muted text-ink-subtle">
                <BoxIcon />
              </div>
              <div>
                <p className="font-mono text-xs font-semibold tracking-wider text-ink uppercase">
                  WIDGET-M
                </p>
                <p className="text-xs text-ink-subtle">Warehouse WH-MAIN</p>
              </div>
            </div>

            <div className="text-right">
              <p className="tabular text-xl font-semibold text-ink">6</p>
              <span className="inline-flex items-center rounded-xs bg-success-surface px-1.5 py-0.5 text-xs font-medium text-success">
                reconciled
              </span>
            </div>
          </div>

          <p className="mb-3 text-xs text-ink-subtle">
            Derived ledger state from 4 atomic movements
          </p>

          <ul className="grid gap-2">
            {PREVIEW_ROWS.map((row) => (
              <li
                key={row.label + row.delta}
                data-preview-row
                className="flex items-center justify-between gap-3 rounded-sm border border-line-subtle bg-surface-muted px-3 py-2 text-md transition-colors hover:border-line hover:bg-accent"
              >
                <div className="grid gap-0.5">
                  <span className="font-mono text-xs font-medium tracking-wide text-ink">
                    {row.label}
                  </span>
                  <span className="text-xs text-ink-subtle">{row.detail}</span>
                </div>
                <span
                  className={`tabular font-mono text-md font-semibold ${
                    row.tone === 'success'
                      ? 'text-success'
                      : row.tone === 'danger'
                        ? 'text-danger'
                        : 'text-warning'
                  }`}
                >
                  {row.delta}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex items-center justify-between border-t border-line-subtle pt-3 text-xs text-ink-subtle">
            <span className="font-mono">CHECK(quantity &gt;= 0)</span>
            <span className="text-success">Passed</span>
          </div>
        </div>
      </div>
    </section>
  );
}
