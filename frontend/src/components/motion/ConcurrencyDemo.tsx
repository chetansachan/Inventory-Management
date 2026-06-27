import { useRef, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { gsap, ScrollTrigger, useGSAP } from '@/motion/gsap';
import { motion } from '@/motion/tokens';
import { useReducedMotion } from '@/motion/useReducedMotion';

type Phase = 'idle' | 'running' | 'done';

export function ConcurrencyDemo() {
  const scope = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const reduced = useReducedMotion();

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;

      const actorA = root.querySelector<HTMLElement>('[data-actor="a"]');
      const actorB = root.querySelector<HTMLElement>('[data-actor="b"]');

      if (reduced) {
        setPhase('done');
        return;
      }
      if (!actorA || !actorB) return;

      const timeline = gsap.timeline({
        paused: true,
        onStart: () => setPhase('running'),
        onComplete: () => setPhase('done'),
      });

      timeline
        .fromTo(
          [actorA, actorB],
          { x: -8, opacity: 0.6 },
          { x: 0, opacity: 1, duration: motion.fast, stagger: 0.05, ease: motion.ease.emphasized },
        )
        .to(actorA, { x: 8, duration: motion.fast, ease: motion.ease.standard }, 0.25)
        .to(actorB, { x: 8, duration: motion.fast, ease: motion.ease.standard }, 0.25)
        .to(actorB, { x: 0, opacity: 0.65, duration: motion.fast, ease: motion.ease.standard }, 0.45)
        .to(actorA, { x: 0, opacity: 1, duration: motion.fast, ease: motion.ease.standard }, 0.55);

      timelineRef.current = timeline;

      const trigger = ScrollTrigger.create({
        trigger: root,
        start: 'top 80%',
        once: true,
        onEnter: () => timeline.play(),
      });

      return () => {
        trigger.kill();
        timeline.kill();
        timelineRef.current = null;
      };
    },
    { scope, dependencies: [reduced] },
  );

  const replay = () => {
    timelineRef.current?.restart();
  };

  const actorAStatus =
    phase === 'done' ? (
      <Badge tone="success">201 · shipped</Badge>
    ) : phase === 'running' ? (
      <Badge tone="neutral">Acquiring lock…</Badge>
    ) : (
      <Badge tone="neutral">Ready</Badge>
    );

  const actorBStatus =
    phase === 'done' ? (
      <Badge tone="danger">409 · insufficient stock</Badge>
    ) : phase === 'running' ? (
      <Badge tone="neutral">Acquiring lock…</Badge>
    ) : (
      <Badge tone="neutral">Ready</Badge>
    );

  return (
    <section className="border-t border-line bg-page py-16 lg:py-24">
      <div className="mx-auto grid max-w-page gap-12 px-4 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:px-10">
        <div className="grid max-w-prose gap-4">
          <div className="inline-flex items-center gap-2 font-mono text-xs text-ink-subtle uppercase">
            <span className="size-1.5 rounded-full bg-warning" />
            Serialized Isolation
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-ink">
            Two staff, one item, no double shipment.
          </h2>

          <p className="text-md leading-relaxed text-ink-subtle">
            Both requests read one unit available. The conditional update runs against the same row,
            so Postgres serialises them: the first matches a row, the second matches none and gets a
            clean 409.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={replay}
              disabled={reduced || phase === 'running'}
            >
              Replay concurrency race
            </Button>
            <span className="text-xs text-ink-subtle">
              {reduced ? 'Reduced motion: final state shown.' : 'Runs automatically on scroll enter.'}
            </span>
          </div>
        </div>

        <div
          ref={scope}
          className="grid gap-4 rounded-lg border border-line bg-surface p-5 shadow-1"
          aria-live="polite"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line-subtle pb-3">
            <div>
              <p className="font-mono text-xs font-semibold tracking-wider text-ink-subtle uppercase">
                Stock Lock · WIDGET-M
              </p>
              <p className="text-xs text-ink-subtle">SELECT FOR UPDATE / Atomic decrement</p>
            </div>
            <div className="text-right">
              <span className="font-mono text-xs text-ink-subtle">Units on hand</span>
              <p
                className="tabular font-mono text-2xl font-semibold text-ink"
                aria-label={`${phase === 'done' ? 0 : 1} on hand`}
              >
                {phase === 'done' ? 0 : 1}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div
              data-actor="a"
              className={`grid gap-2 rounded-sm border p-3.5 transition-all ${
                phase === 'done'
                  ? 'border-success/40 bg-surface-muted'
                  : 'border-line bg-surface-muted'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-ink-subtle">Worker 1</span>
                {actorAStatus}
              </div>
              <p className="text-md font-semibold text-ink">Staff A · ship 1 unit</p>
              <p className="text-xs text-ink-subtle">Warehouse WH-MAIN · Lock granted</p>
            </div>

            <div
              data-actor="b"
              className={`grid gap-2 rounded-sm border p-3.5 transition-all ${
                phase === 'done'
                  ? 'border-danger/40 bg-surface-muted'
                  : 'border-line bg-surface-muted'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-ink-subtle">Worker 2</span>
                {actorBStatus}
              </div>
              <p className="text-md font-semibold text-ink">Staff B · ship 1 unit</p>
              <p className="text-xs text-ink-subtle">Warehouse WH-MAIN · Guard tripped</p>
            </div>
          </div>

          <p className="border-t border-line-subtle pt-3 text-xs text-ink-subtle">
            Final state: one shipment recorded in ledger, one rejected with{' '}
            <code className="rounded-xs border border-line-strong bg-surface-muted px-1.5 py-0.5 font-mono text-xs text-ink">
              INSUFFICIENT_STOCK
            </code>
            . The ledger never drops below 0.
          </p>
        </div>
      </div>
    </section>
  );
}
