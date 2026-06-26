import { getAccessToken } from '@/lib/api/client';
import { refreshSession } from '@/lib/auth/auth';
import type { ImportReport } from '@/lib/api/types';

async function authedFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const run = () => {
    const token = getAccessToken();
    const headers = new Headers(init.headers);
    if (token) headers.set('authorization', `Bearer ${token}`);
    return fetch(url, { ...init, headers });
  };

  let response = await run();
  if (response.status === 401) {
    const token = await refreshSession();
    if (token) response = await run();
  }
  return response;
}

export async function importCsv(
  kind: 'products' | 'stock',
  file: File,
  dryRun: boolean,
): Promise<ImportReport> {
  const body = new FormData();
  body.append('file', file);

  const response = await authedFetch(
    `/api/v1/import/${kind}${dryRun ? '?dryRun=true' : ''}`,
    { method: 'POST', body },
  );

  const payload = (await response.json()) as ImportReport & { message?: string };
  if (!response.ok && !payload.errors) {
    throw new Error(payload.message ?? `Import failed with status ${response.status}`);
  }
  return payload;
}

export async function exportCsv(kind: 'products' | 'stock' | 'movements'): Promise<void> {
  const response = await authedFetch(`/api/v1/export/${kind}`);
  if (!response.ok) throw new Error(`Export failed with status ${response.status}`);

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${kind}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
