import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api/client';
import type {
  AdjustBody,
  Movement,
  ReceiveBody,
  ShipBody,
  StockMutation,
  TransferBody,
} from '@/lib/api/types';

export interface LevelFilters {
  variantId?: string;
  warehouseId?: string;
  limit?: number;
  offset?: number;
}

export interface MovementFilters {
  variantId?: string;
  warehouseId?: string;
  type?: Movement['type'];
  limit?: number;
  after?: string;
}

export function useStockLevels(filters: LevelFilters) {
  return useQuery({
    queryKey: ['stock', 'levels', filters],
    queryFn: () => unwrap(api.GET('/api/v1/stock/', { params: { query: filters } })),
  });
}

export function useMovements(filters: MovementFilters) {
  return useQuery({
    queryKey: ['stock', 'movements', filters],
    queryFn: () => unwrap(api.GET('/api/v1/stock/movements', { params: { query: filters } })),
  });
}

/** Keyset pagination: "Load more" appends the next page; no infinite autoload. */
export function useMovementsInfinite(filters: Omit<MovementFilters, 'after'>) {
  return useInfiniteQuery({
    queryKey: ['stock', 'movements', 'infinite', filters],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/api/v1/stock/movements', {
          params: { query: { ...filters, ...(pageParam ? { after: pageParam } : {}) } },
        }),
      ),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}

function useInvalidateStock() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['stock'] });
    void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    void queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
  };
}

const mutationHeaders = () => ({ 'Idempotency-Key': crypto.randomUUID() });

export function useReceive() {
  const invalidate = useInvalidateStock();
  return useMutation<StockMutation, Error, ReceiveBody>({
    mutationFn: (body) =>
      unwrap(api.POST('/api/v1/stock/receive', { body, headers: mutationHeaders() })),
    onSuccess: invalidate,
  });
}

export function useShip() {
  const invalidate = useInvalidateStock();
  return useMutation<StockMutation, Error, ShipBody>({
    mutationFn: (body) => unwrap(api.POST('/api/v1/stock/ship', { body, headers: mutationHeaders() })),
    onSuccess: invalidate,
  });
}

export function useTransfer() {
  const invalidate = useInvalidateStock();
  return useMutation<StockMutation, Error, TransferBody>({
    mutationFn: (body) =>
      unwrap(api.POST('/api/v1/stock/transfer', { body, headers: mutationHeaders() })),
    onSuccess: invalidate,
  });
}

export function useAdjust() {
  const invalidate = useInvalidateStock();
  return useMutation<StockMutation, Error, AdjustBody>({
    mutationFn: (body) =>
      unwrap(api.POST('/api/v1/stock/adjust', { body, headers: mutationHeaders() })),
    onSuccess: invalidate,
  });
}
