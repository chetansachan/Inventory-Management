import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  accessTokenFor,
  auth,
  buildTestApp,
  createUser,
  resetDb,
  TEST_PASSWORD,
} from '../helpers/app.js';

describe('auth and RBAC', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDb(app);
  });

  it('logs in and resolves the current user', async () => {
    const user = await createUser(app, 'manager', 'manager@test.local');

    const login = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: user.email, password: TEST_PASSWORD },
    });

    expect(login.statusCode).toBe(200);
    const body = login.json();
    expect(body.tokenType).toBe('Bearer');
    expect(body.user.role).toBe('manager');
    expect(body.expiresIn).toBeGreaterThan(0);

    const me = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: auth(body.accessToken),
    });
    expect(me.statusCode).toBe(200);
    expect(me.json().email).toBe(user.email);
  });

  it('rejects a wrong password with 401', async () => {
    const user = await createUser(app, 'staff', 'staff@test.local');

    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: user.email, password: 'wrong-password' },
    });

    expect(res.statusCode).toBe(401);
    expect(res.json().code).toBe('UNAUTHORIZED');
  });

  it('rotates refresh tokens and revokes the family on reuse', async () => {
    const user = await createUser(app, 'staff', 'rotate@test.local');

    const login = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: user.email, password: TEST_PASSWORD },
    });
    const original = login.json().refreshToken as string;

    const rotated = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      payload: { refreshToken: original },
    });
    expect(rotated.statusCode).toBe(200);
    const nextToken = rotated.json().refreshToken as string;
    expect(nextToken).not.toBe(original);

    const replay = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      payload: { refreshToken: original },
    });
    expect(replay.statusCode).toBe(401);

    // reuse detection burns the whole family, including the newly issued token
    const burned = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      payload: { refreshToken: nextToken },
    });
    expect(burned.statusCode).toBe(401);
  });

  it('requires authentication', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/stock' });
    expect(res.statusCode).toBe(401);
    expect(res.json().code).toBe('UNAUTHORIZED');
  });

  it('forbids staff from adjusting stock but allows managers', async () => {
    const staff = await createUser(app, 'staff');
    const manager = await createUser(app, 'manager');

    const payload = {
      variantId: randomUUID(),
      warehouseId: randomUUID(),
      countedQuantity: 5,
      reason: 'cycle count',
    };

    const denied = await app.inject({
      method: 'POST',
      url: '/api/v1/stock/adjust',
      headers: auth(accessTokenFor(app, staff)),
      payload,
    });
    expect(denied.statusCode).toBe(403);
    expect(denied.json().code).toBe('FORBIDDEN');

    // the manager passes the RBAC check (and then fails on the unknown variant)
    const allowed = await app.inject({
      method: 'POST',
      url: '/api/v1/stock/adjust',
      headers: auth(accessTokenFor(app, manager)),
      payload,
    });
    expect(allowed.statusCode).toBe(404);
  });

  it('validates request bodies with TypeBox schemas', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'not-an-email', password: '' },
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.json().details)).toBe(true);
  });

  it('rejects malformed uuids in params', async () => {
    const user = await createUser(app, 'admin');
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/products/not-a-uuid',
      headers: auth(accessTokenFor(app, user)),
    });

    expect(res.statusCode).toBe(400);
  });
});
