import { Type, type Static } from '@sinclair/typebox';
import { envSchema } from 'env-schema';

const EnvSchema = Type.Object({
  NODE_ENV: Type.Union(
    [Type.Literal('development'), Type.Literal('test'), Type.Literal('production')],
    { default: 'development' },
  ),
  HOST: Type.String({ default: '0.0.0.0' }),
  PORT: Type.Integer({ minimum: 1, maximum: 65535, default: 3000 }),
  LOG_LEVEL: Type.String({ default: 'info' }),

  DATABASE_URL: Type.String({ minLength: 1 }),
  DB_POOL_MAX: Type.Integer({ minimum: 1, default: 10 }),

  JWT_SECRET: Type.String({ minLength: 32 }),
  ACCESS_TOKEN_TTL: Type.String({ default: '15m' }),
  REFRESH_TOKEN_TTL_DAYS: Type.Integer({ minimum: 1, default: 30 }),
  ARGON2_MEMORY_COST: Type.Integer({ minimum: 8, default: 19456 }),
  ARGON2_TIME_COST: Type.Integer({ minimum: 1, default: 2 }),

  CORS_ORIGIN: Type.String({ default: '*' }),
  RATE_LIMIT_MAX: Type.Integer({ minimum: 1, default: 300 }),
  RATE_LIMIT_WINDOW: Type.String({ default: '1 minute' }),
  BODY_LIMIT_BYTES: Type.Integer({ minimum: 1024, default: 1048576 }),

  WORKER_POLL_INTERVAL_MS: Type.Integer({ minimum: 100, default: 2000 }),
  LOW_STOCK_WEBHOOK_URL: Type.Optional(Type.String()),
});

export type Env = Static<typeof EnvSchema>;

export const env: Env = envSchema<Env>({
  schema: EnvSchema,
  dotenv: true,
});

export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
