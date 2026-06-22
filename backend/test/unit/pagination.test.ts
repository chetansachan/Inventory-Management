import { describe, expect, it } from 'vitest';
import { decodeCursor, encodeCursor, nextCursorOf } from '../../src/shared/pagination.js';
import { ValidationError } from '../../src/shared/errors.js';

describe('keyset pagination', () => {
  const cursor = { createdAt: '2024-05-01T10:00:00.000Z', id: '9f1b0f0e-0000-4000-8000-000000000000' };

  it('round-trips a cursor', () => {
    expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
  });

  it('produces an opaque base64url string', () => {
    const encoded = encodeCursor(cursor);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(encoded).not.toContain('{');
  });

  it('rejects a malformed cursor', () => {
    expect(() => decodeCursor('not-a-cursor')).toThrow(ValidationError);
  });

  it('returns a cursor only when there is another page', () => {
    const rows = [
      { createdAt: cursor.createdAt, id: cursor.id },
      { createdAt: '2024-04-30T10:00:00.000Z', id: 'aaaaaaaa-0000-4000-8000-000000000000' },
    ];

    expect(nextCursorOf(rows, 2)).toBeNull();

    const paged = [
      { createdAt: cursor.createdAt, id: cursor.id },
      { createdAt: '2024-04-30T10:00:00.000Z', id: 'aaaaaaaa-0000-4000-8000-000000000000' },
    ];
    const next = nextCursorOf(paged, 1);
    expect(next).not.toBeNull();
    expect(decodeCursor(next as string).id).toBe(cursor.id);
    expect(paged).toHaveLength(1);
  });
});
