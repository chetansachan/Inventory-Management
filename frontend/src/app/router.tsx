import { useEffect, useRef, useState } from 'react';
import {
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  redirect,
  useRouterState,
} from '@tanstack/react-router';
import { MarketingLayout } from './layouts/MarketingLayout';
import { ConsoleLayout } from './layouts/ConsoleLayout';
import { HomePage } from '@/pages/marketing/HomePage';
import { FeaturesPage } from '@/pages/marketing/FeaturesPage';
import { LedgerPage } from '@/pages/marketing/LedgerPage';
import { LoginPage } from '@/pages/LoginPage';
import { DashboardPage } from '@/pages/console/DashboardPage';
import { StockPage } from '@/pages/console/StockPage';
import { MovementsPage } from '@/pages/console/MovementsPage';
import { ProductsPage } from '@/pages/console/ProductsPage';
import { OrdersPage } from '@/pages/console/OrdersPage';
import { AlertsPage } from '@/pages/console/AlertsPage';
import { AuditPage } from '@/pages/console/AuditPage';
import { ImportPage } from '@/pages/console/ImportPage';
import { SettingsPage } from '@/pages/console/SettingsPage';
import { ensureSession, getAuthSnapshot } from '@/lib/auth/auth';
import { hasAtLeast } from '@/lib/auth/roles';

const TITLES: Record<string, string> = {
  '/': 'Inventory — stock you can trace',
  '/features': 'Features — Inventory',
  '/ledger': 'The ledger — Inventory',
  '/login': 'Sign in — Inventory',
  '/console': 'Dashboard — Inventory console',
  '/console/stock': 'Stock levels — Inventory console',
  '/console/movements': 'Movements — Inventory console',
  '/console/products': 'Products — Inventory console',
  '/console/orders': 'Purchase orders — Inventory console',
  '/console/alerts': 'Alerts — Inventory console',
  '/console/audit': 'Audit log — Inventory console',
  '/console/import': 'Import and export — Inventory console',
  '/console/settings': 'Warehouses and suppliers — Inventory console',
};

/**
 * Route changes must move focus and update the document title (WCAG 2.4.2,
 * 2.4.3). The first render is skipped so initial load doesn't steal focus.
 */
function RootShell() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const firstRender = useRef(true);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    const title = TITLES[pathname] ?? 'Inventory';
    document.title = title;

    if (firstRender.current) {
      firstRender.current = false;
      return;
    }

    setAnnouncement(`${title} loaded`);
    const heading = document.querySelector<HTMLElement>('#main-content h1');
    if (heading) {
      heading.setAttribute('tabindex', '-1');
      heading.focus({ preventScroll: true });
    }
  }, [pathname]);

  return (
    <>
      <div className="sr-only" role="status" aria-live="polite">
        {announcement}
      </div>
      <Outlet />
    </>
  );
}

function NotFound() {
  return (
    <main id="main-content" className="mx-auto grid max-w-prose gap-3 px-4 py-16">
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p className="text-md text-ink-subtle">
        That route does not exist. Check the address, or go back to the console.
      </p>
      <a
        href="/console"
        className="inline-flex min-h-control w-fit items-center rounded-sm bg-inverse px-4 text-md font-semibold text-ink-inverse"
      >
        Open the console
      </a>
    </main>
  );
}

function RootError({ error, reset }: { error: unknown; reset: () => void }) {
  const message = error instanceof Error ? error.message : 'The page could not be rendered.';
  return (
    <main id="main-content" className="mx-auto grid max-w-prose gap-3 px-4 py-16">
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="text-md text-ink-subtle">{message || 'The page could not be rendered.'}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={reset}
          className="inline-flex min-h-control items-center rounded-sm bg-inverse px-4 text-md font-semibold text-ink-inverse"
        >
          Try again
        </button>
        <a
          href="/"
          className="inline-flex min-h-control items-center rounded-sm border border-line-strong px-4 text-md"
        >
          Back to the site
        </a>
      </div>
    </main>
  );
}

const rootRoute = createRootRoute({
  component: RootShell,
  notFoundComponent: NotFound,
  errorComponent: RootError,
});

const marketingRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'marketing',
  component: MarketingLayout,
});

const homeRoute = createRoute({
  getParentRoute: () => marketingRoute,
  path: '/',
  component: HomePage,
});

const featuresRoute = createRoute({
  getParentRoute: () => marketingRoute,
  path: '/features',
  component: FeaturesPage,
});

const ledgerRoute = createRoute({
  getParentRoute: () => marketingRoute,
  path: '/ledger',
  component: LedgerPage,
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  component: LoginPage,
});

async function requireRole(role: 'staff' | 'manager' | 'admin'): Promise<void> {
  await ensureSession();
  const user = getAuthSnapshot().user;
  if (!user || !hasAtLeast(user.role, role)) {
    throw redirect({ to: '/console' });
  }
}

const consoleRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'console',
  component: ConsoleLayout,
  beforeLoad: async () => {
    await ensureSession();
    if (getAuthSnapshot().status !== 'authenticated') {
      throw redirect({ to: '/login' });
    }
  },
});

const dashboardRoute = createRoute({
  getParentRoute: () => consoleRoute,
  path: '/console',
  component: DashboardPage,
});

const stockRoute = createRoute({
  getParentRoute: () => consoleRoute,
  path: '/console/stock',
  component: StockPage,
});

const movementsRoute = createRoute({
  getParentRoute: () => consoleRoute,
  path: '/console/movements',
  component: MovementsPage,
});

const productsRoute = createRoute({
  getParentRoute: () => consoleRoute,
  path: '/console/products',
  component: ProductsPage,
});

const ordersRoute = createRoute({
  getParentRoute: () => consoleRoute,
  path: '/console/orders',
  component: OrdersPage,
});

const alertsRoute = createRoute({
  getParentRoute: () => consoleRoute,
  path: '/console/alerts',
  component: AlertsPage,
});

const auditRoute = createRoute({
  getParentRoute: () => consoleRoute,
  path: '/console/audit',
  component: AuditPage,
  beforeLoad: () => requireRole('admin'),
});

const importRoute = createRoute({
  getParentRoute: () => consoleRoute,
  path: '/console/import',
  component: ImportPage,
  beforeLoad: () => requireRole('manager'),
});

const settingsRoute = createRoute({
  getParentRoute: () => consoleRoute,
  path: '/console/settings',
  component: SettingsPage,
});

const routeTree = rootRoute.addChildren([
  marketingRoute.addChildren([homeRoute, featuresRoute, ledgerRoute]),
  loginRoute,
  consoleRoute.addChildren([
    dashboardRoute,
    stockRoute,
    movementsRoute,
    productsRoute,
    ordersRoute,
    alertsRoute,
    auditRoute,
    importRoute,
    settingsRoute,
  ]),
]);

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  scrollRestoration: true,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
