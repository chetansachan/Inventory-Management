import { useRef, useState } from 'react';
import { gsap, ScrollTrigger, useGSAP } from '@/motion/gsap';
import { motion } from '@/motion/tokens';
import { useReducedMotion } from '@/motion/useReducedMotion';
import { Button } from '@/components/ui/Button';

const EVENTS = [
  {
    step: '01',
    label: 'Receive',
    detail: 'Pallet arrives at WH-MAIN',
    delta: 10,
    balance: 10,
    tone: 'success',
  },
  {
    step: '02',
    label: 'Ship',
    detail: 'Order 1042 leaves WH-MAIN',
    delta: -4,
    balance: 6,
    tone: 'danger',
  },
  {
    step: '03',
    label: 'Transfer out',
    detail: 'WH-MAIN sends 2 to WH-EAST',
    delta: -2,
    balance: 4,
    tone: 'warning',
  },
  {
    step: '04',
    label: 'Transfer in',
    detail: 'WH-EAST receives 2',
    delta: 2,
    balance: 6,
    tone: 'success',
  },
];

const CLOSING_BALANCE = 6;

export function LedgerStory() {
  const section = useRef<HTMLElement>(null);
  const balance = useRef<HTMLParagraphElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [isPlaying, setIsPlaying] = useState(false);

  useGSAP(
    () => {
      const rows = gsap.utils.toArray<HTMLElement>('[data-ledger-row]', section.current);
      const balanceElement = balance.current;
      if (!balanceElement) return;

      if (reduced) {
        gsap.set(rows, { opacity: 1, y: 0 });
        balanceElement.textContent = String(CLOSING_BALANCE);
        return;
      }

      // Initial state: reveal rows when entering view, animate balance
      gsap.set(rows, { opacity: 0, y: 12 });
      balanceElement.textContent = '0';

      const counter = { value: 0 };
      const write = () => {
        balanceElement.textContent = String(Math.round(counter.value));
      };

      const timeline = gsap.timeline({
        paused: true,
        onStart: () => setIsPlaying(true),
        onComplete: () => {
          setIsPlaying(false);
          balanceElement.textContent = String(CLOSING_BALANCE);
        },
      });

      EVENTS.forEach((event, index) => {
        const row = rows[index];
        if (!row) return;
        timeline
          .to(
            row,
            { opacity: 1, y: 0, duration: 0.35, ease: motion.ease.standard },
            index * 0.35,
          )
          .to(
            counter,
            { value: event.balance, duration: 0.35, ease: 'none', onUpdate: write },
            index * 0.35,
          );
      });

      const trigger = ScrollTrigger.create({
        trigger: section.current,
        start: 'top 75%',
        once: true,
        onEnter: () => timeline.play(),
      });

      return () => {
        trigger.kill();
        timeline.kill();
      };
    },
    { scope: section, dependencies: [reduced] },
  );

  const handleManualReplay = () => {
    const rows = gsap.utils.toArray<HTMLElement>('[data-ledger-row]', section.current);
    const balanceElement = balance.current;
    if (!balanceElement || isPlaying) return;

    setIsPlaying(true);
    gsap.set(rows, { opacity: 0, y: 12 });
    balanceElement.textContent = '0';

    const counter = { value: 0 };
    const write = () => {
      balanceElement.textContent = String(Math.round(counter.value));
    };

    const timeline = gsap.timeline({
      onComplete: () => {
        setIsPlaying(false);
        balanceElement.textContent = String(CLOSING_BALANCE);
      },
    });

    EVENTS.forEach((event, index) => {
      const row = rows[index];
      if (!row) return;
      timeline
        .to(row, { opacity: 1, y: 0, duration: 0.3, ease: motion.ease.standard }, index * 0.3)
        .to(
          counter,
          { value: event.balance, duration: 0.3, ease: 'none', onUpdate: write },
          index * 0.3,
        );
    });
  };

  return (
    <section ref={section} className="relative border-t border-line bg-page py-16 lg:py-24">
      <div className="mx-auto grid max-w-page gap-12 px-4 lg:grid-cols-2 lg:items-center lg:px-10">
        <div className="grid max-w-prose gap-4">
          <div className="inline-flex items-center gap-2 font-mono text-xs text-ink-subtle uppercase">
            <span className="size-1.5 rounded-full bg-success" />
            Immutable Audit Trail
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-ink">
            Every count is a history you can replay.
          </h2>

          <p className="text-md leading-relaxed text-ink-subtle">
            Receipts are positive, shipments negative, transfers come in pairs. The balance is the
            sum — so no one can quietly overwrite stock to make a number look right.
          </p>

          <ol className="grid gap-2 text-md text-ink-subtle">
            <li className="flex items-start gap-2.5 rounded-xs border border-line-subtle bg-surface px-3 py-2">
              <span className="font-mono text-xs text-ink">01</span>
              <span>Append the movement event to the append-only table.</span>
            </li>
            <li className="flex items-start gap-2.5 rounded-xs border border-line-subtle bg-surface px-3 py-2">
              <span className="font-mono text-xs text-ink">02</span>
              <span>Update the cached level in the exact same transaction.</span>
            </li>
            <li className="flex items-start gap-2.5 rounded-xs border border-line-subtle bg-surface px-3 py-2">
              <span className="font-mono text-xs text-ink">03</span>
              <span>Let the Postgres CHECK constraint reject any negative balance.</span>
            </li>
          </ol>

          <div className="pt-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleManualReplay}
              disabled={reduced || isPlaying}
            >
              {isPlaying ? 'Replaying ledger…' : 'Replay ledger steps'}
            </Button>
          </div>
        </div>

        <div
          ref={cardRef}
          className="grid gap-4 rounded-lg border border-line bg-surface p-5 shadow-1"
        >
          <div className="flex items-end justify-between gap-3 border-b border-line-subtle pb-3">
            <div>
              <p className="font-mono text-xs font-semibold tracking-wider text-ink-subtle uppercase">
                Derived Balance · WIDGET-M
              </p>
              <p className="sr-only">Closing balance {CLOSING_BALANCE}</p>
              <div className="flex items-baseline gap-2">
                <p
                  ref={balance}
                  aria-hidden="true"
                  className="tabular font-mono text-3xl font-semibold text-ink"
                >
                  {CLOSING_BALANCE}
                </p>
                <span className="text-xs text-ink-subtle">units</span>
              </div>
            </div>
            <span className="rounded-xs border border-line-strong bg-surface-muted px-2 py-1 text-xs text-ink-subtle">
              derived, never typed
            </span>
          </div>

          <ul className="grid gap-2">
            {EVENTS.map((event) => (
              <li
                key={event.step + event.label}
                data-ledger-row
                className="grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-sm border border-line-subtle bg-surface-muted px-3 py-2.5 transition-colors hover:border-line hover:bg-accent"
              >
                <span className="font-mono text-xs text-ink-subtle">{event.step}</span>
                <span className="grid gap-0.5">
                  <span className="text-md font-medium text-ink">{event.label}</span>
                  <span className="text-xs text-ink-subtle">{event.detail}</span>
                </span>
                <span
                  className={`tabular font-mono text-md font-semibold ${
                    event.tone === 'success'
                      ? 'text-success'
                      : event.tone === 'danger'
                        ? 'text-danger'
                        : 'text-warning'
                  }`}
                >
                  {event.delta > 0 ? `+${event.delta}` : `−${Math.abs(event.delta)}`}
                </span>
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-between border-t border-line-subtle pt-3 text-xs text-ink-subtle">
            <span>Reconciliation engine</span>
            <span className="font-mono text-success">SUM(delta) = 6 · 0 drift</span>
          </div>
        </div>
      </div>
    </section>
  );
}
