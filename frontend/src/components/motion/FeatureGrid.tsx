import { Reveal } from '@/motion/Reveal';
import { SectionHeading } from '@/components/ui/PageHeader';

const FEATURES = [
  {
    code: '01',
    title: 'Append-only ledger',
    body: 'Movements are never updated or deleted. Corrections are compensating adjustments, so history stays honest.',
  },
  {
    code: '02',
    title: 'Cached levels, same transaction',
    body: 'Reads stay instant, and the projection is updated with the movement that caused it.',
  },
  {
    code: '03',
    title: 'Database-enforced invariants',
    body: 'CHECK constraints reject negative levels and wrong-signed movements even if application code is wrong.',
  },
  {
    code: '04',
    title: 'Concurrency that holds',
    body: 'Atomic conditional decrements and ordered row locks; deadlocks are retried automatically.',
  },
  {
    code: '05',
    title: 'Idempotent writes',
    body: 'An Idempotency-Key replays the original response instead of double-posting a receipt.',
  },
  {
    code: '06',
    title: 'Purchase orders',
    body: 'Draft to received with guarded over-receipt protection and optimistic version checks.',
  },
  {
    code: '07',
    title: 'Low-stock outbox',
    body: 'Alerts are written with the movement and drained by a worker, so a notification never invents state.',
  },
  {
    code: '08',
    title: 'Audit you can query',
    body: 'Every catalog and stock change records actor, request id and before/after snapshots.',
  },
];

export function FeatureGrid() {
  return (
    <section className="border-t border-line bg-page py-16 lg:py-24">
      <div className="mx-auto grid max-w-page gap-12 px-4 lg:px-10">
        <SectionHeading
          eyebrow="Built for operators"
          title="The ledger is the product."
          description="Everything else in the console is a view over movements that already happened."
        />

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature, index) => (
            <Reveal key={feature.title} delay={index * 0.03}>
              <article className="group grid h-full content-start gap-2 rounded-lg border border-line bg-surface p-4 shadow-1 transition-all hover:border-line-strong hover:bg-surface-muted hover:shadow-glow">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-ink-subtle">{feature.code}</span>
                  <span className="size-1 rounded-full bg-line-strong transition-colors group-hover:bg-ink-subtle" />
                </div>
                <h3 className="text-md font-semibold text-ink">{feature.title}</h3>
                <p className="text-sm leading-relaxed text-ink-subtle">{feature.body}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
