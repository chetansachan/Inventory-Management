import { isApiError } from '@/lib/api/client';

export function describeError(error: unknown): string {
  if (isApiError(error)) {
    if (error.code === 'INSUFFICIENT_STOCK') {
      const details = error.details as { available?: number } | undefined;
      const available = details?.available;
      return available === undefined
        ? 'Not enough stock for this movement.'
        : `Not enough stock. ${available} available in that warehouse.`;
    }
    if (error.code === 'VERSION_CONFLICT') {
      return 'Someone else changed this record. Reload the latest version and try again.';
    }
    if (error.code === 'OVER_RECEIPT') {
      return 'That receipt would exceed the ordered quantity.';
    }
    return error.message;
  }
  return error instanceof Error ? error.message : 'Request failed. Try again.';
}
