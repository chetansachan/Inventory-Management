import { Link } from '@tanstack/react-router';
import { LedgerStory } from '@/components/motion/LedgerStory';
import { ClosingCta } from '@/components/motion/ClosingCta';
import { SectionHeading } from '@/components/ui/PageHeader';
import { Reveal } from '@/motion/Reveal';

const DETAILS = [
  {
    code: 'FAQ-01',
    heading: 'Why not just store a number?',
    body: 'A number can be overwritten by two requests at once, and it leaves no record of who changed it. Summing events gives you concurrency safety, an audit trail and a reproducible balance for free.',
  },
  {
    code: 'FAQ-02',
    heading: 'What happens under contention?',
    body: 'A shipment is a conditional UPDATE. Postgres locks the row, re-checks the guard after the competing transaction commits, and returns zero rows if stock is gone. The API maps that to 409 INSUFFICIENT_STOCK.',
  },
  {
    code: 'FAQ-03',
    heading: 'How are mistakes corrected?',
    body: 'With an ADJUSTMENT movement that carries a reason. Nothing is edited or deleted, so the ledger still explains the current count months later.',
  },
  {
    code: 'FAQ-04',
    heading: 'How do you know the cache is honest?',
    body: 'A reconciliation job compares stock_levels with the SUM of movements and reports drift. The console can show the same comparison on demand.',
  },
];

export function LedgerPage() {
  return (
    <>
      <section className="bg-page py-16 lg:py-24">
        <div className="mx-auto max-w-page px-4 lg:px-10">
          <SectionHeading
            eyebrow="The Ledger Engine"
            title="Stock is the sum of its movements."
            description="A receipt adds. A shipment subtracts. A transfer does both, in one transaction, with a shared transfer id."
          />

          <div className="mt-10 grid gap-3 md:grid-cols-2">
            {DETAILS.map((detail, index) => (
              <Reveal key={detail.heading} delay={index * 0.03}>
                <article className="group grid h-full content-start gap-2 rounded-lg border border-line bg-surface p-5 shadow-1 transition-all hover:border-line-strong hover:bg-surface-muted">
                  <span className="font-mono text-xs text-ink-subtle">{detail.code}</span>
                  <h2 className="text-lg font-semibold text-ink">{detail.heading}</h2>
                  <p className="text-sm leading-relaxed text-ink-subtle">{detail.body}</p>
                </article>
              </Reveal>
            ))}
          </div>

          <Reveal className="mt-10">
            <div className="rounded-lg border border-line bg-surface p-6 shadow-1">
              <div className="flex items-center gap-2">
                <span className="size-1.5 rounded-full bg-success" />
                <h2 className="text-lg font-semibold text-ink">Inspect it yourself</h2>
              </div>
              <p className="mt-2 max-w-prose text-sm text-ink-subtle">
                Open the console, receive a few units, then compare the movement table with the stock
                level. The numbers are derived, and the API docs show the exact request shapes.
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <Link
                  to="/console/stock"
                  className="inline-flex min-h-control items-center rounded-sm bg-inverse px-4 text-sm font-medium text-ink-inverse hover:bg-inverse-hover"
                >
                  Open stock levels
                </Link>
                <Link
                  to="/console/movements"
                  className="inline-flex min-h-control items-center rounded-sm border border-line-strong bg-surface-muted px-4 text-sm text-ink hover:bg-accent"
                >
                  Open movements ledger
                </Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <LedgerStory />
      <ClosingCta />
    </>
  );
}
