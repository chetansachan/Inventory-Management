import { Outlet } from '@tanstack/react-router';
import { SiteFooter, SiteNav } from '@/components/nav/SiteNav';

export function MarketingLayout() {
  return (
    <div className="min-h-screen bg-page text-ink">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <SiteNav />
      <main id="main-content">{<Outlet />}</main>
      <SiteFooter />
    </div>
  );
}
