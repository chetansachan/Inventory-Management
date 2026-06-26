import { Link, Outlet, useRouterState } from '@tanstack/react-router';
import { useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Button } from '@/components/ui/Button';
import { CloseIcon } from '@/components/ui/icons';
import { describeRole, hasAtLeast } from '@/lib/auth/roles';
import { logout } from '@/lib/auth/auth';
import { useAuth } from '@/lib/auth/useAuth';
import { cn } from '@/lib/cn';

interface NavItem {
  to: string;
  label: string;
  minimumRole?: 'manager' | 'admin';
}

const SECTIONS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Overview',
    items: [{ to: '/console', label: 'Dashboard' }],
  },
  {
    label: 'Inventory',
    items: [
      { to: '/console/stock', label: 'Stock levels' },
      { to: '/console/movements', label: 'Movements' },
    ],
  },
  {
    label: 'Catalog',
    items: [
      { to: '/console/products', label: 'Products' },
      { to: '/console/settings', label: 'Warehouses & suppliers' },
    ],
  },
  {
    label: 'Purchasing',
    items: [{ to: '/console/orders', label: 'Purchase orders' }],
  },
  {
    label: 'Signals',
    items: [
      { to: '/console/alerts', label: 'Alerts' },
      { to: '/console/audit', label: 'Audit log', minimumRole: 'admin' },
    ],
  },
  {
    label: 'Data',
    items: [{ to: '/console/import', label: 'Import & export', minimumRole: 'manager' }],
  },
];

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth();
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  return (
    <nav aria-label="Console" className="grid gap-6">
      {SECTIONS.map((section) => {
        const items = section.items.filter((item) => {
          if (!item.minimumRole || !user) return !item.minimumRole;
          return hasAtLeast(user.role, item.minimumRole);
        });
        if (items.length === 0) return null;

        return (
          <div key={section.label} className="grid gap-1">
            <p className="px-2 font-mono text-xs font-semibold tracking-wider text-ink-subtle uppercase">
              {section.label}
            </p>
            {items.map((item) => {
              const active =
                item.to === '/console'
                  ? pathname === '/console'
                  : pathname === item.to || pathname.startsWith(`${item.to}/`);

              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex min-h-control items-center justify-between rounded-sm px-2.5 py-1 text-sm transition-colors',
                    active
                      ? 'bg-accent font-medium text-ink'
                      : 'text-ink-subtle hover:bg-accent/60 hover:text-ink',
                  )}
                >
                  <span>{item.label}</span>
                  {active && <span aria-hidden="true" className="size-1.5 rounded-full bg-ink" />}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}

export function ConsoleLayout() {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-page text-ink">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div className="mx-auto grid max-w-page lg:grid-cols-[240px_1fr]">
        <aside className="hidden border-r border-line bg-surface px-3 py-5 lg:sticky lg:top-0 lg:block lg:h-screen lg:overflow-y-auto">
          <div className="mb-8 flex items-center justify-between px-2">
            <Link to="/" className="flex items-center gap-2 text-md font-semibold text-ink">
              <span
                aria-hidden="true"
                className="grid size-6 place-items-center rounded-xs border border-line-strong bg-surface-muted font-mono text-xs font-bold text-ink"
              >
                I
              </span>
              <span>Inventory</span>
            </Link>
            <span className="rounded-xs border border-line-strong bg-surface-muted px-1.5 py-0.5 font-mono text-xs text-ink-subtle">
              console
            </span>
          </div>

          <SidebarNav />

          <div className="mt-12 grid gap-2 border-t border-line-subtle px-2 pt-4">
            <div className="grid gap-0.5">
              <p className="truncate text-sm font-medium text-ink">{user?.email}</p>
              <p className="font-mono text-xs text-ink-subtle">{user ? describeRole(user) : ''}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => void logout()} className="justify-start px-2">
              Sign out
            </Button>
          </div>
        </aside>

        <div className="min-w-0">
          <div className="flex items-center justify-between gap-2 border-b border-line bg-surface px-4 py-2.5 lg:hidden">
            <Link to="/console" className="flex items-center gap-2 text-md font-semibold text-ink">
              <span
                aria-hidden="true"
                className="grid size-5 place-items-center rounded-xs border border-line bg-surface-muted font-mono text-xs font-bold text-ink"
              >
                I
              </span>
              <span>Console</span>
            </Link>
            <DialogPrimitive.Root open={menuOpen} onOpenChange={setMenuOpen}>
              <DialogPrimitive.Trigger asChild>
                <Button variant="secondary" size="sm" aria-label="Open console menu">
                  Menu
                </Button>
              </DialogPrimitive.Trigger>
              <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-surface-base/80 backdrop-blur-sm" />
                <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 w-[calc(100vw-var(--spacing-11))] overflow-y-auto border-r border-line bg-surface p-5 text-ink shadow-1">
                  <div className="mb-6 flex items-center justify-between">
                    <DialogPrimitive.Title className="text-lg font-semibold">
                      Console menu
                    </DialogPrimitive.Title>
                    <DialogPrimitive.Close asChild>
                      <button
                        type="button"
                        aria-label="Close console menu"
                        className="min-h-control rounded-xs p-2 text-ink-subtle hover:bg-accent hover:text-ink"
                      >
                        <CloseIcon />
                      </button>
                    </DialogPrimitive.Close>
                  </div>
                  <DialogPrimitive.Description className="sr-only">
                    Console navigation and account actions.
                  </DialogPrimitive.Description>
                  <SidebarNav onNavigate={() => setMenuOpen(false)} />
                  <div className="mt-10 grid gap-2 border-t border-line-subtle pt-4">
                    <p className="truncate text-sm font-medium text-ink">{user?.email}</p>
                    <p className="font-mono text-xs text-ink-subtle">{user ? describeRole(user) : ''}</p>
                    <Button variant="ghost" size="sm" onClick={() => void logout()} className="justify-start px-2">
                      Sign out
                    </Button>
                  </div>
                </DialogPrimitive.Content>
              </DialogPrimitive.Portal>
            </DialogPrimitive.Root>
          </div>

          <main id="main-content" className="grid gap-8 px-4 py-8 lg:px-8">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
