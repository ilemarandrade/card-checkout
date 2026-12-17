export type DomainErrorCode = 'VALIDATION' | 'PRODUCT_NOT_FOUND';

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
