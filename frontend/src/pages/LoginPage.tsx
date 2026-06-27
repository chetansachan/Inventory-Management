import { useEffect, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { ArrowRightIcon, AlertIcon } from '@/components/ui/icons';
import { login } from '@/lib/auth/auth';
import { isApiError } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/useAuth';

const DEMO_ACCOUNTS = [
  { label: 'Manager', email: 'manager@inventory.local' },
  { label: 'Staff', email: 'staff@inventory.local' },
  { label: 'Admin', email: 'admin@inventory.local' },
];

export function LoginPage() {
  const navigate = useNavigate();
  const { status } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (status === 'authenticated') void navigate({ to: '/console' });
  }, [status, navigate]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      await navigate({ to: '/console' });
    } catch (cause) {
      if (isApiError(cause) && cause.status === 401) {
        setError('Email or password is incorrect.');
      } else {
        setError(cause instanceof Error ? cause.message : 'Sign in failed. Try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-page text-ink lg:grid-cols-2">
      {/* Left Brand Showcase */}
      <div className="relative hidden flex-col justify-between border-r border-line bg-surface p-10 lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(255,255,255,0.05),transparent_60%)]"
        />

        <Link to="/" className="flex items-center gap-2.5 text-md font-semibold text-ink">
          <span
            aria-hidden="true"
            className="grid size-6 place-items-center rounded-xs border border-line-strong bg-surface-muted font-mono text-xs font-bold text-ink"
          >
            I
          </span>
          <span>Inventory</span>
        </Link>

        <div className="relative grid max-w-prose gap-4">
          <div className="inline-flex w-fit items-center gap-2 rounded-xl border border-line-strong bg-surface-muted px-3 py-1 text-xs text-ink-subtle">
            <span className="size-1.5 rounded-full bg-success" />
            <span className="font-mono uppercase tracking-wider text-ink">Usage</span>
            <span className="text-line-strong">/</span>
            <span>Console Access</span>
          </div>

          <p className="text-3xl font-semibold tracking-tight text-ink">
            Every number has a history.
          </p>
          <p className="text-md leading-relaxed text-ink-subtle">
            Sign in to receive stock, ship orders, transfer between warehouses and inspect the
            ledger behind each count.
          </p>

          <div className="grid gap-2 border-t border-line-subtle pt-4 text-xs text-ink-subtle">
            <div className="flex items-center gap-2">
              <span className="size-1 rounded-full bg-ink-subtle" />
              <span>Immutable append-only ledger entries</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="size-1 rounded-full bg-ink-subtle" />
              <span>Multi-actor concurrency with row-level Postgres locks</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="size-1 rounded-full bg-ink-subtle" />
              <span>Optimistic version concurrency on document writes</span>
            </div>
          </div>
        </div>

        <p className="font-mono text-xs text-ink-subtle">
          Stock is the sum of its movements · v0.1.0
        </p>
      </div>

      {/* Right Login Form */}
      <main id="main-content" className="grid content-center gap-6 bg-page px-6 py-12 sm:px-12 lg:px-16">
        <div className="grid max-w-prose gap-2">
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Sign in to the console
          </h1>
          <p className="text-sm text-ink-subtle">
            Seeded accounts cover each role. Password for all:{' '}
            <code className="rounded-xs border border-line-strong bg-surface-muted px-1.5 py-0.5 font-mono text-xs text-ink">
              password123
            </code>
          </p>
        </div>

        <form
          onSubmit={onSubmit}
          className="grid max-w-prose gap-4 rounded-lg border border-line bg-surface p-6 shadow-1"
          noValidate
        >
          <Field id="email" label="Email" required>
            {(aria) => (
              <Input
                {...aria}
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
              />
            )}
          </Field>

          <Field id="password" label="Password" required>
            {(aria) => (
              <Input
                {...aria}
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            )}
          </Field>

          {error ? (
            <p role="alert" className="flex items-center gap-1.5 text-sm text-danger">
              <AlertIcon className="size-4" />
              {error}
            </p>
          ) : null}

          <Button type="submit" loading={submitting} block className="mt-1">
            Sign in
          </Button>
        </form>

        <div className="grid max-w-prose gap-3 border-t border-line-subtle pt-4">
          <p className="font-mono text-xs tracking-wider text-ink-subtle uppercase">
            Quick fill demo accounts
          </p>
          <div className="flex flex-wrap gap-2">
            {DEMO_ACCOUNTS.map((account) => (
              <Button
                key={account.email}
                variant="secondary"
                size="sm"
                onClick={() => {
                  setEmail(account.email);
                  setPassword('password123');
                }}
              >
                {account.label}
              </Button>
            ))}
          </div>
          <Link
            to="/"
            className="mt-2 inline-flex items-center gap-1 text-sm text-ink-subtle hover:text-ink hover:underline"
          >
            Back to marketing site
            <ArrowRightIcon className="size-3.5" />
          </Link>
        </div>
      </main>
    </div>
  );
}
