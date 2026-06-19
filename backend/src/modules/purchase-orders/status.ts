import type { PurchaseOrderStatus } from '../../db/types.js';

export interface ReceivableLine {
  quantityOrdered: number;
  quantityReceived: number;
}

/**
 * Pure status derivation, kept out of the service so it can be unit tested:
 * nothing received -> submitted, everything received -> received, otherwise
 * partially_received.
 */
export function computePurchaseOrderStatus(lines: ReceivableLine[]): PurchaseOrderStatus {
  if (lines.length === 0) return 'submitted';
  if (lines.every((line) => line.quantityReceived >= line.quantityOrdered)) return 'received';
  if (lines.some((line) => line.quantityReceived > 0)) return 'partially_received';
  return 'submitted';
}
