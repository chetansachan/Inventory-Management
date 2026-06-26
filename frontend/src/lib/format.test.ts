import { describe, expect, it } from 'vitest';
import {
  formatDelta,
  formatMoney,
  formatNumber,
  humanizeAction,
  formatRelative,
} from '@/lib/format';

describe('format helpers', () => {
  it('renders money from integer cents', () => {
    expect(formatMoney(1234)).toMatch(/12\.34/);
    expect(formatMoney(0)).toMatch(/0\.00/);
  });

  it('formats quantities with grouping', () => {
    expect(formatNumber(12000)).toBe('12,000');
  });

  it('keeps the sign explicit for deltas', () => {
    expect(formatDelta(10)).toBe('+10');
    expect(formatDelta(-4)).toBe('-4');
  });

  it('humanises audit action names', () => {
    expect(humanizeAction('stock.ship')).toBe('stock · ship');
    expect(humanizeAction('purchase_order.receive')).toBe('purchase order · receive');
  });

  it('formats a recent timestamp relatively', () => {
    const iso = new Date(Date.now() - 5 * 60_000).toISOString();
    expect(formatRelative(iso)).toMatch(/minute/);
  });
});
