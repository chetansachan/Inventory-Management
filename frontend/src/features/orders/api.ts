import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api/client';
import type {
  CreatePurchaseOrderBody,
  PurchaseOrder,
  PurchaseOrderPage,
  ReceivePurchaseOrderBody,
} from '@/lib/api/types';

export interface PurchaseOrderFilters {
  status?: PurchaseOrder['status'];
  supplierId?: string;
  warehouseId?: string;
  limit?: number;
  offset?: number;
}

export function usePurchaseOrders(filters: PurchaseOrderFilters = {}) {
  return useQuery({
    queryKey: ['purchase-orders', filters],
    queryFn: () =>
      unwrap(api.GET('/api/v1/purchase-orders/', { params: { query: filters } })),
  });
}

export function usePurchaseOrder(id: string | null) {
  return useQuery({
    queryKey: ['purchase-orders', 'detail', id],
    enabled: Boolean(id),
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/purchase-orders/{id}', { params: { path: { id: id as string } } }),
      ),
  });
}

function useInvalidateOrders() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
    void queryClient.invalidateQueries({ queryKey: ['stock'] });
  };
}

export function useCreatePurchaseOrder() {
  const invalidate = useInvalidateOrders();
  return useMutation({
    mutationFn: (body: CreatePurchaseOrderBody) =>
      unwrap(api.POST('/api/v1/purchase-orders/', { body })),
    onSuccess: invalidate,
  });
}

export function useSubmitPurchaseOrder() {
  const invalidate = useInvalidateOrders();
  return useMutation({
    mutationFn: ({ id, version }: { id: string; version: number }) =>
      unwrap(
        api.POST('/api/v1/purchase-orders/{id}/submit', {
          params: { path: { id } },
          body: { version },
        }),
      ),
    onSuccess: invalidate,
  });
}

export function useCancelPurchaseOrder() {
  const invalidate = useInvalidateOrders();
  return useMutation({
    mutationFn: ({ id, version }: { id: string; version: number }) =>
      unwrap(
        api.POST('/api/v1/purchase-orders/{id}/cancel', {
          params: { path: { id } },
          body: { version },
        }),
      ),
    onSuccess: invalidate,
  });
}

export function useReceivePurchaseOrder() {
  const invalidate = useInvalidateOrders();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: ReceivePurchaseOrderBody }) =>
      unwrap(
        api.POST('/api/v1/purchase-orders/{id}/receive', {
          params: { path: { id } },
          body,
          headers: { 'Idempotency-Key': crypto.randomUUID() },
        }),
      ),
    onSuccess: invalidate,
  });
}

export type { PurchaseOrderPage };
