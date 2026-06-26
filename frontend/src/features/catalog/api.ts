import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api/client';
import type {
  CreateProductBody,
  CreateSupplierBody,
  CreateVariantBody,
  CreateWarehouseBody,
  ProductPage,
  SupplierPage,
  VariantPage,
  WarehousePage,
} from '@/lib/api/types';

export interface ProductFilters {
  limit?: number;
  offset?: number;
  q?: string;
  active?: boolean;
}

export function useProducts(filters: ProductFilters = {}) {
  return useQuery({
    queryKey: ['products', filters],
    queryFn: () => unwrap(api.GET('/api/v1/products/', { params: { query: filters } })),
  });
}

export function useVariants(productId: string | undefined) {
  return useQuery({
    queryKey: ['variants', productId],
    enabled: Boolean(productId),
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/products/{id}/variants', {
          params: { path: { id: productId as string }, query: { limit: 200 } },
        }),
      ),
  });
}

export function useWarehouses() {
  return useQuery({
    queryKey: ['warehouses'],
    queryFn: () =>
      unwrap(api.GET('/api/v1/warehouses/', { params: { query: { limit: 200, active: true } } })),
    staleTime: 60_000,
  });
}

export function useSuppliers() {
  return useQuery({
    queryKey: ['suppliers'],
    queryFn: () =>
      unwrap(api.GET('/api/v1/suppliers/', { params: { query: { limit: 200, active: true } } })),
    staleTime: 60_000,
  });
}

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: () => unwrap(api.GET('/api/v1/categories/', { params: { query: { limit: 200 } } })),
    staleTime: 60_000,
  });
}

/** Flattened variant list for pickers. Fine for console-sized catalogs. */
export function useAllVariants() {
  return useQuery({
    queryKey: ['variants', 'all'],
    staleTime: 60_000,
    queryFn: async () => {
      const products = await unwrap(
        api.GET('/api/v1/products/', { params: { query: { limit: 200, active: true } } }),
      );
      const pages = await Promise.all(
        products.items.map((product) =>
          unwrap(
            api.GET('/api/v1/products/{id}/variants', {
              params: { path: { id: product.id }, query: { limit: 200, active: true } },
            }),
          ),
        ),
      );
      return pages.flatMap((page) => page.items);
    },
  });
}

export function useCreateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateProductBody) => unwrap(api.POST('/api/v1/products/', { body })),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['products'] }),
  });
}

export function useCreateVariant(productId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateVariantBody) =>
      unwrap(
        api.POST('/api/v1/products/{id}/variants', {
          params: { path: { id: productId } },
          body,
        }),
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['variants', productId] });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });
}

export function useCreateWarehouse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateWarehouseBody) => unwrap(api.POST('/api/v1/warehouses/', { body })),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['warehouses'] }),
  });
}

export function useCreateSupplier() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateSupplierBody) => unwrap(api.POST('/api/v1/suppliers/', { body })),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['suppliers'] }),
  });
}

export type { ProductPage, SupplierPage, VariantPage, WarehousePage };
