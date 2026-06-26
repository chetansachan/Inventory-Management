import {
  api,
  getAccessToken,
  setAccessToken,
  setTokenProvider,
  setUnauthorizedHandler,
  unwrap,
} from '@/lib/api/client';
import type { TokenPair, User } from '@/lib/api/types';

const REFRESH_KEY = 'inventory.refresh-token';

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

export interface AuthSnapshot {
  user: User | null;
  status: AuthStatus;
}

let snapshot: AuthSnapshot = { user: null, status: 'loading' };
const listeners = new Set<() => void>();

function publish(next: AuthSnapshot): void {
  snapshot = next;
  for (const listener of listeners) listener();
}

export function getAuthSnapshot(): AuthSnapshot {
  return snapshot;
}

export function subscribeAuth(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function tokenExpiry(token: string): number | null {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const decoded = JSON.parse(atob(payload.replaceAll('-', '+').replaceAll('_', '/'))) as {
      exp?: number;
    };
    return decoded.exp ? decoded.exp * 1000 : null;
  } catch {
    return null;
  }
}

function storeTokens(pair: TokenPair): void {
  setAccessToken(pair.accessToken);
  localStorage.setItem(REFRESH_KEY, pair.refreshToken);
  publish({ user: pair.user, status: 'authenticated' });
}

function clearSession(): void {
  setAccessToken(null);
  localStorage.removeItem(REFRESH_KEY);
  publish({ user: null, status: 'anonymous' });
}

let refreshPromise: Promise<string | null> | null = null;

/**
 * Raw fetch on purpose: the refresh call must not go through the client's
 * interceptor chain, which would recurse.
 */
export function refreshSession(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  const refreshToken = localStorage.getItem(REFRESH_KEY);
  if (!refreshToken) {
    publish({ user: null, status: 'anonymous' });
    return Promise.resolve(null);
  }

  refreshPromise = (async () => {
    try {
      const response = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!response.ok) throw new Error('refresh failed');
      const pair = (await response.json()) as TokenPair;
      storeTokens(pair);
      return pair.accessToken;
    } catch {
      clearSession();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

let bootstrapPromise: Promise<void> | null = null;

/** Awaited by route guards so a hard refresh doesn't bounce to /login. */
export function ensureSession(): Promise<void> {
  if (!bootstrapPromise) {
    bootstrapPromise = (async () => {
      const token = getAccessToken() ?? (await refreshSession());
      if (!token) {
        publish({ user: null, status: 'anonymous' });
        return;
      }

      try {
        const user = await unwrap(api.GET('/api/v1/auth/me'));
        publish({ user, status: 'authenticated' });
      } catch {
        clearSession();
      }
    })();
  }

  return bootstrapPromise;
}

export async function login(email: string, password: string): Promise<User> {
  const pair = await unwrap(api.POST('/api/v1/auth/login', { body: { email, password } }));
  storeTokens(pair);
  return pair.user;
}

export async function logout(): Promise<void> {
  const refreshToken = localStorage.getItem(REFRESH_KEY);
  const accessToken = getAccessToken();

  clearSession();

  if (refreshToken) {
    try {
      await fetch('/api/v1/auth/logout', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({ refreshToken }),
      });
    } catch {
      // logging out locally is enough
    }
  }
}

setTokenProvider(async () => {
  const token = getAccessToken();
  if (!token) return null;
  const expiry = tokenExpiry(token);
  if (expiry && expiry - Date.now() < 30_000) return refreshSession();
  return token;
});

setUnauthorizedHandler(() => refreshSession());
