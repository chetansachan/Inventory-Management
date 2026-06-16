import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { env } from '../../config/env.js';
import { UnauthorizedError } from '../../shared/errors.js';
import { verifyPassword } from '../../shared/password.js';
import { NotFoundError } from '../../shared/errors.js';
import type { DbOrTrx } from '../../shared/pagination.js';
import {
  findUserByEmail,
  findUserById,
  toUserResponse,
  type UserRow,
} from '../users/users.repository.js';
import type { TokenPairResponse } from './auth.schemas.js';

const REFRESH_TTL_MS = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

interface TokenMeta {
  ip: string | null;
  userAgent: string | null;
}

async function createTokenPair(
  app: FastifyInstance,
  db: DbOrTrx,
  user: UserRow,
  meta: TokenMeta,
): Promise<{ pair: TokenPairResponse; refreshTokenId: string }> {
  const accessToken = app.jwt.sign({
    sub: user.id,
    email: user.email,
    role: user.role,
    type: 'access',
  });

  const decoded = app.jwt.decode<{ exp?: number }>(accessToken);
  const rawRefreshToken = randomBytes(48).toString('base64url');
  const refreshTokenId = randomUUID();

  await db
    .insertInto('refreshTokens')
    .values({
      id: refreshTokenId,
      userId: user.id,
      tokenHash: sha256(rawRefreshToken),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      userAgent: meta.userAgent,
      ip: meta.ip,
    })
    .execute();

  return {
    pair: {
      accessToken,
      refreshToken: rawRefreshToken,
      tokenType: 'Bearer',
      expiresIn: decoded?.exp
        ? Math.max(1, decoded.exp - Math.floor(Date.now() / 1000))
        : 900,
      user: toUserResponse(user),
    },
    refreshTokenId,
  };
}

export async function login(
  app: FastifyInstance,
  input: { email: string; password: string } & TokenMeta,
): Promise<TokenPairResponse> {
  const user = await findUserByEmail(app.db, input.email);
  const valid = user?.active === true && (await verifyPassword(user.passwordHash, input.password));
  if (!user || !valid) throw new UnauthorizedError('Invalid email or password');

  const { pair } = await createTokenPair(app, app.db, user, {
    ip: input.ip,
    userAgent: input.userAgent,
  });
  return pair;
}

export async function refreshTokens(
  app: FastifyInstance,
  input: { refreshToken: string } & TokenMeta,
): Promise<TokenPairResponse> {
  const tokenHash = sha256(input.refreshToken);

  const outcome = await app.withTransaction(async (trx) => {
    const row = await trx
      .selectFrom('refreshTokens')
      .selectAll()
      .where('tokenHash', '=', tokenHash)
      .forUpdate()
      .executeTakeFirst();

    if (!row) return { kind: 'invalid' as const };

    if (row.revokedAt) {
      // A rotated token came back: assume theft and burn the whole family.
      await trx
        .updateTable('refreshTokens')
        .set({ revokedAt: new Date() })
        .where('userId', '=', row.userId)
        .where('revokedAt', 'is', null)
        .execute();
      return { kind: 'reused' as const };
    }

    if (row.expiresAt.getTime() <= Date.now()) return { kind: 'expired' as const };

    const user = await findUserById(trx, row.userId);
    if (!user || !user.active) return { kind: 'inactive' as const };

    const { pair, refreshTokenId } = await createTokenPair(app, trx, user, {
      ip: input.ip,
      userAgent: input.userAgent,
    });

    await trx
      .updateTable('refreshTokens')
      .set({ revokedAt: new Date(), replacedBy: refreshTokenId })
      .where('id', '=', row.id)
      .execute();

    return { kind: 'ok' as const, pair };
  });

  if (outcome.kind === 'ok') return outcome.pair;
  if (outcome.kind === 'reused') throw new UnauthorizedError('Refresh token has been revoked');
  if (outcome.kind === 'expired') throw new UnauthorizedError('Refresh token expired');
  if (outcome.kind === 'inactive') throw new UnauthorizedError('Account is not active');
  throw new UnauthorizedError('Invalid refresh token');
}

export async function logout(app: FastifyInstance, refreshToken: string): Promise<void> {
  await app.db
    .updateTable('refreshTokens')
    .set({ revokedAt: new Date() })
    .where('tokenHash', '=', sha256(refreshToken))
    .where('revokedAt', 'is', null)
    .execute();
}

export async function getMe(app: FastifyInstance, userId: string) {
  const user = await findUserById(app.db, userId);
  if (!user || !user.active) throw new NotFoundError('User', userId);
  return toUserResponse(user);
}
