export type DomainErrorCode =
  | 'VALIDATION'
  | 'PRODUCT_NOT_FOUND'
  | 'TRANSACTION_NOT_FOUND'
  | 'CUSTOMER_NOT_FOUND'
  | 'DELIVERY_NOT_FOUND'
  | 'OUT_OF_STOCK'
  | 'IDEMPOTENCY_CONFLICT'
  | 'IDEMPOTENCY_KEY_TAKEN'
  | 'INVALID_TRANSITION'
  | 'PAYMENT_REJECTED'
  | 'PAYMENT_PROVIDER_UNAVAILABLE';

export interface DomainError {
  code: DomainErrorCode;
  message: string;
  details?: Record<string, unknown>;
}

export function validationError(message: string, details?: Record<string, unknown>): DomainError {
  return details ? { code: 'VALIDATION', message, details } : { code: 'VALIDATION', message };
}

export function productNotFound(id: string): DomainError {
  return {
    code: 'PRODUCT_NOT_FOUND',
    message: `Product ${id} not found`,
    details: { productId: id },
  };
}

export function paymentRejected(details?: Record<string, unknown>): DomainError {
  const message = 'The payment provider rejected the payment';
  return details
    ? { code: 'PAYMENT_REJECTED', message, details }
    : { code: 'PAYMENT_REJECTED', message };
}

export function paymentProviderUnavailable(details?: Record<string, unknown>): DomainError {
  const message = 'The payment provider is unavailable';
  return details
    ? { code: 'PAYMENT_PROVIDER_UNAVAILABLE', message, details }
    : { code: 'PAYMENT_PROVIDER_UNAVAILABLE', message };
}

export function transactionNotFound(id: string): DomainError {
  return {
    code: 'TRANSACTION_NOT_FOUND',
    message: `Transaction ${id} not found`,
    details: { transactionId: id },
  };
}

export function customerNotFound(id: string): DomainError {
  return {
    code: 'CUSTOMER_NOT_FOUND',
    message: `Customer ${id} not found`,
    details: { customerId: id },
  };
}

export function deliveryNotFound(id: string): DomainError {
  return {
    code: 'DELIVERY_NOT_FOUND',
    message: `Delivery ${id} not found`,
    details: { deliveryId: id },
  };
}

export function outOfStock(productId: string, requested: number, available: number): DomainError {
  return {
    code: 'OUT_OF_STOCK',
    message: `Product ${productId} has ${available} units, ${requested} requested`,
    details: { productId, requested, available },
  };
}

export function idempotencyConflict(idempotencyKey: string): DomainError {
  return {
    code: 'IDEMPOTENCY_CONFLICT',
    message: `Idempotency key ${idempotencyKey} was already used with a different request`,
    details: { idempotencyKey },
  };
}

/** The key was inserted by a concurrent request; the use case answers with a replay and only surfaces this (409) if the retry finds no row. */
export function idempotencyKeyTaken(idempotencyKey: string): DomainError {
  return {
    code: 'IDEMPOTENCY_KEY_TAKEN',
    message: `Idempotency key ${idempotencyKey} was taken by a concurrent request`,
    details: { idempotencyKey },
  };
}

export function invalidTransition(entity: string, from: string, to: string): DomainError {
  return {
    code: 'INVALID_TRANSITION',
    message: `${entity} cannot move from ${from} to ${to}`,
    details: { entity, from, to },
  };
}
