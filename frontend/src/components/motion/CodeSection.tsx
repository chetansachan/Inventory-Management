import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowRightIcon, CheckIcon } from '@/components/ui/icons';
import { Reveal } from '@/motion/Reveal';

const SNIPPET = `POST /api/v1/stock/ship
Authorization: Bearer <token>
Idempotency-Key: 8f14e45f-ceea-467f-a4f1

{
  "variantId": "b2c79f12-4e08-4122",
  "warehouseId": "6ac18031-7b3e-4fa0",
  "quantity": 1
}`;

export function CodeSection() {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(SNIPPET);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback if clipboard API not available
    }
  };

  return (
    <section className="border-t border-line bg-page py-16 lg:py-24">
      <div className="mx-auto grid max-w-page gap-12 px-4 lg:grid-cols-2 lg:items-center lg:px-10">
        <Reveal className="grid max-w-prose gap-4">
          <div className="inline-flex items-center gap-2 font-mono text-xs text-ink-subtle uppercase">
            <span className="size-1.5 rounded-full bg-link-bright" />
            Type-Safe OpenApi 3.1
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-ink">
            One schema, four jobs.
          </h2>

          <p className="text-md leading-relaxed text-ink-subtle">
            A TypeBox definition validates the request, types the handler, serialises the response and
            generates the OpenAPI document the console builds against.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href="/docs"
              className="inline-flex min-h-control items-center gap-2 rounded-sm bg-inverse px-5 text-md font-medium text-ink-inverse transition-colors hover:bg-inverse-hover"
            >
              Open API reference
              <ArrowRightIcon />
            </a>
            <Link
              to="/console/stock"
              className="inline-flex min-h-control items-center gap-2 rounded-sm border border-line-strong bg-surface px-5 text-md text-ink transition-colors hover:bg-accent"
            >
              Try a shipment
            </Link>
          </div>
        </Reveal>

        <Reveal delay={0.05}>
          <div className="relative overflow-hidden rounded-lg border border-line bg-code shadow-1">
            <div className="flex items-center justify-between border-b border-line-subtle bg-surface px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-line-strong" />
                <span className="size-2.5 rounded-full bg-line-strong" />
                <span className="size-2.5 rounded-full bg-line-strong" />
                <span className="ml-2 font-mono text-xs text-ink-subtle">curl / stock-ship.http</span>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-xs border border-line-strong bg-surface-muted px-2 py-1 font-mono text-xs text-ink-subtle transition-colors hover:bg-accent hover:text-ink"
              >
                {copied ? (
                  <>
                    <CheckIcon className="size-3 text-success" />
                    <span>Copied</span>
                  </>
                ) : (
                  <span>Copy</span>
                )}
              </button>
            </div>
            <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-ink">
              <code>{SNIPPET}</code>
            </pre>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
