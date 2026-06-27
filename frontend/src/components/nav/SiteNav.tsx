import { Link, useRouterState } from '@tanstack/react-router';
import { useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ArrowRightIcon, CloseIcon } from '@/components/ui/icons';
import { cn } from '@/lib/cn';

const NAV_ITEMS = [
  { to: '/', label: 'Home' },
  { to: '/features', label: 'Features' },
  { to: '/ledger', label: 'The ledger' },
] as const;

const navLink =
  'inline-flex min-h-control items-center rounded-xs px-3 py-1 text-sm text-ink-subtle transition-colors duration-fast hover:bg-accent hover:text-ink';
const navLinkActive = 'bg-accent text-ink font-medium';

export function SiteNav() {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-page/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-page items-center justify-between gap-4 px-4 py-2.5 lg:px-10">
        <Link to="/" className="flex items-center gap-2.5 text-md font-semibold text-ink">
          <span
            aria-hidden="true"
            className="grid size-6 place-items-center rounded-xs border border-line-strong bg-surface font-mono text-xs font-bold text-ink"
          >
            I
          </span>
          <span>Inventory</span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map((item) => {
            const active = item.to === '/' ? pathname === '/' : pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={cn(navLink, active && navLinkActive)}
              >
                {item.label}
              </Link>
            );
          })}
          <a href="/docs" className={navLink}>
            API docs
          </a>
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Link
            to="/console"
            className="inline-flex min-h-control items-center gap-1.5 rounded-sm bg-inverse px-3.5 text-sm font-medium text-ink-inverse transition-colors duration-fast hover:bg-inverse-hover active:scale-[0.98]"
          >
            Open console
            <ArrowRightIcon className="size-3.5" />
          </Link>
        </div>

        <DialogPrimitive.Root open={menuOpen} onOpenChange={setMenuOpen}>
          <DialogPrimitive.Trigger asChild>
            <button
              type="button"
              className="inline-flex min-h-control items-center rounded-xs border border-line-strong bg-surface px-3 text-sm text-ink md:hidden"
              aria-label="Open navigation menu"
            >
              Menu
            </button>
          </DialogPrimitive.Trigger>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-surface-base/80 backdrop-blur-sm" />
            <DialogPrimitive.Content className="fixed inset-x-0 top-0 z-50 grid gap-4 border-b border-line bg-surface p-5 text-ink shadow-1">
              <div className="flex items-center justify-between">
                <DialogPrimitive.Title className="text-lg font-semibold">
                  Navigation
                </DialogPrimitive.Title>
                <DialogPrimitive.Close asChild>
                  <button
                    type="button"
                    aria-label="Close navigation menu"
                    className="min-h-control rounded-xs p-2 text-ink-subtle hover:bg-accent hover:text-ink"
                  >
                    <CloseIcon />
                  </button>
                </DialogPrimitive.Close>
              </div>

              <DialogPrimitive.Description className="sr-only">
                Site sections and console shortcut.
              </DialogPrimitive.Description>

              <nav aria-label="Mobile" className="grid gap-1">
                {NAV_ITEMS.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-touch items-center rounded-xs px-3 text-md text-ink-subtle hover:bg-accent hover:text-ink"
                  >
                    {item.label}
                  </Link>
                ))}
                <a
                  href="/docs"
                  className="flex min-h-touch items-center rounded-xs px-3 text-md text-ink-subtle hover:bg-accent hover:text-ink"
                >
                  API docs
                </a>
              </nav>

              <Link
                to="/console"
                onClick={() => setMenuOpen(false)}
                className="mt-2 inline-flex min-h-touch items-center justify-center gap-2 rounded-sm bg-inverse px-4 text-md font-medium text-ink-inverse"
              >
                Open console
                <ArrowRightIcon />
              </Link>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface py-12 text-ink">
      <div className="mx-auto grid max-w-page gap-8 px-4 lg:grid-cols-3 lg:px-10">
        <div className="grid gap-2">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="grid size-5 place-items-center rounded-xs border border-line bg-surface-muted font-mono text-xs font-bold text-ink"
            >
              I
            </span>
            <p className="text-md font-semibold">Inventory</p>
          </div>
          <p className="max-w-prose text-sm text-ink-subtle">
            Stock is the sum of its movements. Every count traces back to an event that cannot be
            edited.
          </p>
          <div className="flex items-center gap-2 pt-2 text-xs text-ink-subtle">
            <span className="size-1.5 rounded-full bg-success" />
            <span>Operational systems running</span>
          </div>
        </div>

        <nav aria-label="Footer product" className="grid content-start gap-1.5">
          <p className="font-mono text-xs tracking-wider text-ink-subtle uppercase">Product</p>
          <Link to="/features" className="text-sm text-ink-subtle hover:text-ink">
            Features
          </Link>
          <Link to="/ledger" className="text-sm text-ink-subtle hover:text-ink">
            The ledger
          </Link>
          <Link to="/console" className="text-sm text-ink-subtle hover:text-ink">
            Console
          </Link>
        </nav>

        <nav aria-label="Footer resources" className="grid content-start gap-1.5">
          <p className="font-mono text-xs tracking-wider text-ink-subtle uppercase">Resources</p>
          <a href="/docs" className="text-sm text-ink-subtle hover:text-ink">
            API reference
          </a>
          <a href="/health" className="text-sm text-ink-subtle hover:text-ink">
            Service health
          </a>
          <span className="font-mono text-xs text-ink-subtle">WCAG 2.2 AA compliant</span>
        </nav>
      </div>
    </footer>
  );
}
