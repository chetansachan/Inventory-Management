import { FeatureGrid } from '@/components/motion/FeatureGrid';
import { CodeSection } from '@/components/motion/CodeSection';
import { ClosingCta } from '@/components/motion/ClosingCta';
import { SectionHeading } from '@/components/ui/PageHeader';
import { Reveal } from '@/motion/Reveal';

const RULES = [
  {
    code: 'RULE-01',
    title: 'Stock Projection',
    rule: 'Levels are a cache of SUM(quantity_delta). They are written in the exact same transaction as the movement.',
  },
  {
    code: 'RULE-02',
    title: 'Movement Invariance',
    rule: 'Append-only. UPDATE and DELETE are blocked by a trigger and revoked from the application role.',
  },
  {
    code: 'RULE-03',
    title: 'Deadlock-Free Transfers',
    rule: 'Two rows sharing a transfer_id, locked in warehouse-id order so opposite transfers cannot deadlock.',
  },
  {
    code: 'RULE-04',
    title: 'Optimistic Documents',
    rule: 'Products and purchase orders use a version column; stale writes return 409 VERSION_CONFLICT.',
  },
  {
    code: 'RULE-05',
    title: 'Idempotent Retries',
    rule: 'Idempotency-Key is reserved in the same transaction as the write, so a retry replays the response.',
  },
  {
    code: 'RULE-06',
    title: 'Outbox Alerts',
    rule: 'A partial unique index allows one open alert per variant and warehouse, with an outbox row for the worker.',
  },
];

export function FeaturesPage() {
  return (
    <>
      <section className="bg-page py-16 lg:py-24">
        <div className="mx-auto max-w-page px-4 lg:px-10">
          <SectionHeading
            eyebrow="Architecture & Guarantees"
            title="Operational guarantees, not dashboards over guesses."
            description="Each guarantee is enforced below the HTTP layer, then surfaced in the console with the recovery path the operator needs."
          />

          <div className="mt-10 grid gap-3 md:grid-cols-2">
            {RULES.map((item, index) => (
              <Reveal key={item.title} delay={index * 0.03}>
                <article className="group grid h-full content-start gap-2 rounded-lg border border-line bg-surface p-5 shadow-1 transition-all hover:border-line-strong hover:bg-surface-muted">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-ink-subtle">{item.code}</span>
                    <span className="size-1 rounded-full bg-line-strong transition-colors group-hover:bg-success" />
                  </div>
                  <h2 className="text-lg font-semibold text-ink">{item.title}</h2>
                  <p className="text-sm leading-relaxed text-ink-subtle">{item.rule}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <FeatureGrid />
      <CodeSection />
      <ClosingCta />
    </>
  );
}
