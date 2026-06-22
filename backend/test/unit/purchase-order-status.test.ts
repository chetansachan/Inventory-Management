import { describe, expect, it } from 'vitest';
import { computePurchaseOrderStatus } from '../../src/modules/purchase-orders/status.js';

describe('computePurchaseOrderStatus', () => {
  it('stays submitted when nothing has been received', () => {
    expect(
      computePurchaseOrderStatus([
        { quantityOrdered: 5, quantityReceived: 0 },
        { quantityOrdered: 2, quantityReceived: 0 },
      ]),
    ).toBe('submitted');
  });

  it('becomes partially_received when only some lines arrived', () => {
    expect(
      computePurchaseOrderStatus([
        { quantityOrdered: 5, quantityReceived: 5 },
        { quantityOrdered: 2, quantityReceived: 0 },
      ]),
    ).toBe('partially_received');
  });

  it('becomes partially_received when a line is partially fulfilled', () => {
    expect(computePurchaseOrderStatus([{ quantityOrdered: 5, quantityReceived: 3 }])).toBe(
      'partially_received',
    );
  });

  it('becomes received when every line is complete', () => {
    expect(
      computePurchaseOrderStatus([
        { quantityOrdered: 5, quantityReceived: 5 },
        { quantityOrdered: 2, quantityReceived: 2 },
      ]),
    ).toBe('received');
  });

  it('treats an empty order as submitted', () => {
    expect(computePurchaseOrderStatus([])).toBe('submitted');
  });
});
