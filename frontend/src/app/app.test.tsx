import { render, screen } from '@testing-library/react';
import { RouterProvider } from '@tanstack/react-router';
import { describe, expect, it, vi } from 'vitest';

// Motion is not under test here; keep the render deterministic in jsdom.
vi.mock('@/motion/gsap', () => ({
  gsap: {
    set: () => {},
    to: () => ({ kill: () => {} }),
    fromTo: () => ({ kill: () => {} }),
    timeline: () => ({ to: () => ({ kill: () => {} }), kill: () => {}, scrollTrigger: null }),
    utils: { toArray: () => [] },
    matchMedia: () => ({ add: () => {}, revert: () => {} }),
    defaults: () => {},
  },
  ScrollTrigger: { create: () => ({ kill: () => {} }) },
  Flip: {},
  useGSAP: () => {},
}));

import { Providers } from './providers';
import { router } from './router';

describe('app shell', () => {
  it('renders the marketing home with its primary heading', async () => {
    render(
      <Providers>
        <RouterProvider router={router} />
      </Providers>,
    );

    const heading = await screen.findByRole('heading', {
      level: 1,
      name: /stock you can trace/i,
    });
    expect(heading).toBeInTheDocument();

    expect(screen.getAllByRole('link', { name: /the ledger/i }).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /open console/i })).toHaveAttribute('href', '/console');
  });
});
