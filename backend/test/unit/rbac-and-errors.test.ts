import { describe, expect, it } from 'vitest';
import { hasAtLeast, isRole, ROLE_RANK } from '../../src/shared/roles.js';
import { toErrorResponse } from '../../src/plugins/error-handler.js';
import { InsufficientStockError, NotFoundError } from '../../src/shared/errors.js';

describe('role hierarchy', () => {
  it('orders staff below manager below admin', () => {
    expect(ROLE_RANK.staff).toBeLessThan(ROLE_RANK.manager);
    expect(ROLE_RANK.manager).toBeLessThan(ROLE_RANK.admin);
  });

  it('checks the minimum role', () => {
    expect(hasAtLeast('staff', 'staff')).toBe(true);
    expect(hasAtLeast('staff', 'manager')).toBe(false);
    expect(hasAtLeast('manager', 'staff')).toBe(true);
    expect(hasAtLeast('admin', 'manager')).toBe(true);
  });

  it('recognises only known roles', () => {
    expect(isRole('admin')).toBe(true);
    expect(isRole('root')).toBe(false);
    expect(isRole(undefined)).toBe(false);
  });
});

describe('error mapping', () => {
  it('maps stock conflicts to 409', () => {
    const { statusCode, body } = toErrorResponse(new InsufficientStockError('v', 'w', 5, 2));
    expect(statusCode).toBe(409);
    expect(body.code).toBe('INSUFFICIENT_STOCK');
    expect(body.details).toMatchObject({ requested: 5, available: 2 });
  });

  it('maps not found to 404', () => {
    const { statusCode, body } = toErrorResponse(new NotFoundError('Product', 'abc'));
    expect(statusCode).toBe(404);
    expect(body.message).toContain('abc');
  });

  it('maps postgres violations', () => {
    expect(toErrorResponse({ code: '23505' }).body.code).toBe('UNIQUE_VIOLATION');
    expect(toErrorResponse({ code: '23503' }).statusCode).toBe(422);
    expect(toErrorResponse({ code: '23514' }).statusCode).toBe(409);
    expect(toErrorResponse({ code: '23514', constraint: 'stock_levels_non_negative' }).body.details).toEqual(
      { constraint: 'stock_levels_non_negative' },
    );
    expect(toErrorResponse({ code: '42501' }).statusCode).toBe(403);
    expect(toErrorResponse({ code: '40001' }).statusCode).toBe(503);
  });

  it('hides internal errors', () => {
    const { statusCode, body } = toErrorResponse(new Error('connection string leaked'));
    expect(statusCode).toBe(500);
    expect(body.message).toBe('Internal server error');
  });

  it('maps ajv validation failures', () => {
    const { statusCode, body } = toErrorResponse({
      statusCode: 400,
      message: 'body must have required property sku',
      validation: [{ instancePath: '/sku', message: 'is required', keyword: 'required' }],
    });
    expect(statusCode).toBe(400);
    expect(body.code).toBe('VALIDATION_ERROR');
    expect(body.details).toEqual([{ path: '/sku', message: 'is required', keyword: 'required' }]);
  });
});
