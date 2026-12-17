export type DomainErrorCode =
  'VALIDATION' | 'PRODUCT_NOT_FOUND' | 'PAYMENT_REJECTED' | 'PAYMENT_PROVIDER_UNAVAILABLE';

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
