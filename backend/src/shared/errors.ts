export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Bad request', details?: unknown) {
    super(400, 'BAD_REQUEST', message, details);
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Validation failed', details?: unknown) {
    super(400, 'VALIDATION_ERROR', message, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super(401, 'UNAUTHORIZED', message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Insufficient permissions') {
    super(403, 'FORBIDDEN', message);
  }
}

export class NotFoundError extends AppError {
  constructor(resource = 'Resource', id?: string) {
    super(404, 'NOT_FOUND', id ? `${resource} ${id} not found` : `${resource} not found`, {
      resource,
      id,
    });
  }
}

export class ConflictError extends AppError {
  constructor(code = 'CONFLICT', message = 'Conflict', details?: unknown) {
    super(409, code, message, details);
  }
}

export class InsufficientStockError extends AppError {
  constructor(
    readonly variantId: string,
    readonly warehouseId: string,
    readonly requested: number,
    readonly available: number,
  ) {
    super(
      409,
      'INSUFFICIENT_STOCK',
      `Insufficient stock: requested ${requested}, available ${available}`,
      { variantId, warehouseId, requested, available },
    );
  }
}

export class OptimisticLockError extends AppError {
  constructor(resource: string, id: string) {
    super(409, 'VERSION_CONFLICT', `${resource} ${id} was modified by someone else`, {
      resource,
      id,
    });
  }
}

export class IdempotencyConflictError extends AppError {
  constructor(code: 'IDEMPOTENCY_KEY_REUSED' | 'IDEMPOTENCY_IN_PROGRESS', message: string) {
    super(409, code, message);
  }
}
