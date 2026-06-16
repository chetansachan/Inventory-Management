import fp from 'fastify-plugin';
import type { FastifyError, FastifyInstance } from 'fastify';
import { AppError } from '../shared/errors.js';
import type { ErrorResponse } from '../shared/schemas.js';

interface PostgresError {
  code?: string;
  constraint?: string;
  detail?: string;
  message?: string;
}

const PG_MAP: Record<string, { statusCode: number; code: string; message: string }> = {
  '23505': { statusCode: 409, code: 'UNIQUE_VIOLATION', message: 'Duplicate value' },
  '23503': { statusCode: 422, code: 'FOREIGN_KEY_VIOLATION', message: 'Referenced record is invalid' },
  '23514': { statusCode: 409, code: 'CHECK_VIOLATION', message: 'Operation violates a data constraint' },
  '42501': { statusCode: 403, code: 'FORBIDDEN', message: 'Operation is not permitted' },
  '22P02': { statusCode: 400, code: 'INVALID_INPUT', message: 'Invalid input syntax' },
  '40001': { statusCode: 503, code: 'SERIALIZATION_FAILURE', message: 'Please retry the request' },
  '40P01': { statusCode: 503, code: 'DEADLOCK_DETECTED', message: 'Please retry the request' },
};

export function toErrorResponse(error: unknown): { statusCode: number; body: ErrorResponse } {
  if (error instanceof AppError) {
    return {
      statusCode: error.statusCode,
      body: {
        statusCode: error.statusCode,
        code: error.code,
        message: error.message,
        ...(error.details === undefined ? {} : { details: error.details }),
      },
    };
  }

  const pgError = error as PostgresError;
  const mapped = pgError.code ? PG_MAP[pgError.code] : undefined;
  if (mapped) {
    return {
      statusCode: mapped.statusCode,
      body: {
        statusCode: mapped.statusCode,
        code: mapped.code,
        message: pgError.code === '42501' && pgError.message ? pgError.message : mapped.message,
        ...(pgError.constraint ? { details: { constraint: pgError.constraint } } : {}),
      },
    };
  }

  const fastifyError = error as FastifyError;
  if (fastifyError.validation) {
    return {
      statusCode: 400,
      body: {
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: fastifyError.validation.map((issue) => ({
          path: issue.instancePath,
          message: issue.message,
          keyword: issue.keyword,
        })),
      },
    };
  }

  if (fastifyError.statusCode && fastifyError.statusCode < 500) {
    return {
      statusCode: fastifyError.statusCode,
      body: {
        statusCode: fastifyError.statusCode,
        code: fastifyError.code ?? 'HTTP_ERROR',
        message: fastifyError.message,
      },
    };
  }

  return {
    statusCode: 500,
    body: { statusCode: 500, code: 'INTERNAL_ERROR', message: 'Internal server error' },
  };
}

export default fp(
  async (app: FastifyInstance) => {
    app.setErrorHandler((error, request, reply) => {
      const { statusCode, body } = toErrorResponse(error);

      if (statusCode >= 500) {
        request.log.error({ err: error }, 'request failed');
      } else {
        request.log.info({ err: error, statusCode }, 'request rejected');
      }

      reply.status(statusCode).send(body);
    });

    app.setNotFoundHandler((request, reply) => {
      reply.status(404).send({
        statusCode: 404,
        code: 'NOT_FOUND',
        message: `Route ${request.method} ${request.url} not found`,
      });
    });
  },
  { name: 'error-handler' },
);
