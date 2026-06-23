import createClient from 'openapi-fetch';
import type { paths } from './schema';
import type { ErrorBody } from './types';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, body: Partial<ErrorBody> | undefined) {
    super(body?.message ?? `Request failed with status ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = body?.code ?? 'REQUEST_FAILED';
    this.details = body?.details;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

let accessToken: string | null = null;
let tokenProvider: (() => Promise<string | null>) | null = null;
let unauthorizedHandler: (() => Promise<string | null>) | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

/** Registered by the auth store; refreshes if the in-memory token is stale. */
export function setTokenProvider(provider: () => Promise<string | null>): void {
  tokenProvider = provider;
}

/** Registered by the auth store; forces a refresh after a 401. */
export function setUnauthorizedHandler(handler: () => Promise<string | null>): void {
  unauthorizedHandler = handler;
}

export const api = createClient<paths>({
  baseUrl: '/',
  credentials: 'same-origin',
});

api.use({
  async onRequest({ request }) {
    const token = tokenProvider ? await tokenProvider() : accessToken;
    if (token) request.headers.set('authorization', `Bearer ${token}`);
    return request;
  },

  async onResponse({ request, response }) {
    if (response.status !== 401 || !unauthorizedHandler) return response;
    if (request.headers.get('x-auth-retried') === '1') return response;

    const token = await unauthorizedHandler();
    if (!token) return response;

    // Only bodies that have not been streamed can be replayed. GET is safe.
    if (request.method !== 'GET') return response;

    const headers = new Headers(request.headers);
    headers.set('authorization', `Bearer ${token}`);
    headers.set('x-auth-retried', '1');
    return fetch(new Request(request, { headers }));
  },
});

/** Turns an openapi-fetch result into data or a typed ApiError. */
export async function unwrap<T>(
  result: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  const { data, error, response } = await result;
  if (!response.ok || data === undefined) {
    throw new ApiError(response.status, error as Partial<ErrorBody> | undefined);
  }
  return data;
}
