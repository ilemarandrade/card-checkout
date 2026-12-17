import { HttpError } from './http-error';
import { DomainError, DomainErrorCode } from '../../../domain/domain-error';

interface ErrorRow {
  status: number;
  message: string;
}

/** One row per domain error code (catalog in docs/api/conventions.md section 2). */
const ERROR_MAP: Record<DomainErrorCode, ErrorRow> = {
  VALIDATION: { status: 400, message: 'La solicitud tiene datos inválidos.' },
  PRODUCT_NOT_FOUND: { status: 404, message: 'El producto no existe.' },
  TRANSACTION_NOT_FOUND: { status: 404, message: 'La transacción no existe.' },
  CUSTOMER_NOT_FOUND: { status: 404, message: 'El cliente no existe.' },
  DELIVERY_NOT_FOUND: { status: 404, message: 'La entrega no existe.' },
  OUT_OF_STOCK: { status: 409, message: 'No hay stock suficiente para esta compra.' },
  IDEMPOTENCY_CONFLICT: { status: 409, message: 'Esta solicitud ya se envió con otros datos.' },
  IDEMPOTENCY_KEY_TAKEN: { status: 409, message: 'Esta solicitud ya se está procesando.' },
  INVALID_TRANSITION: { status: 409, message: 'La transacción ya no se puede modificar.' },
  PAYMENT_REJECTED: {
    status: 422,
    message: 'El proveedor de pagos rechazó la tarjeta o los términos.',
  },
  PAYMENT_PROVIDER_UNAVAILABLE: {
    status: 502,
    message: 'El proveedor de pagos no respondió. Estamos verificando tu pago.',
  },
};

export function statusFor(code: DomainErrorCode): number {
  return ERROR_MAP[code].status;
}

export function toHttpError(error: DomainError): HttpError {
  const row = ERROR_MAP[error.code];
  return new HttpError(row.status, error.code, row.message);
}
