import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api/client';
import type { AlertPage, AuditLogPage } from '@/lib/api/types';

export function useAlerts(status: 'open' | 'acknowledged' | 'resolved' | undefined = 'open') {
  return useQuery({
    queryKey: ['alerts', status],
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/alerts/', {
          params: { query: { limit: 100, ...(status ? { status } : {}) } },
        }),
      ),
  });
}

export function useAcknowledgeAlert() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.POST('/api/v1/alerts/{id}/acknowledge', { params: { path: { id } } })),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['alerts'] }),
  });
}

export interface AuditFilters {
  entityType?: string;
  entityId?: string;
  action?: string;
  limit?: number;
  after?: string;
}

export function useAuditLogs(filters: AuditFilters = {}) {
  return useQuery({
    queryKey: ['audit', filters],
    queryFn: () =>
      unwrap(api.GET('/api/v1/audit-logs/', { params: { query: filters } })),
  });
}

export function useAuditLogsInfinite(filters: Omit<AuditFilters, 'after'> = {}) {
  return useInfiniteQuery({
    queryKey: ['audit', 'infinite', filters],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/api/v1/audit-logs/', {
          params: { query: { ...filters, ...(pageParam ? { after: pageParam } : {}) } },
        }),
      ),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}

export type { AlertPage, AuditLogPage };
