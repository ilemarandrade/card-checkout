import { HttpError } from './http-error';
import { DomainError, DomainErrorCode } from '../../../domain/domain-error';
import type { ApiErrorDetails } from '../response/api-response';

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

/** The only `details` keys a client may see; everything else (card token, provider text, reason) stays in logs. */
const PUBLIC_DETAIL_KEYS = ['transactionId', 'available'] as const;

function publicDetails(error: DomainError): ApiErrorDetails | undefined {
  const picked: ApiErrorDetails = {};
  for (const key of PUBLIC_DETAIL_KEYS) {
    const value = error.details?.[key];
    if (value !== undefined) picked[key] = value;
  }
  return Object.keys(picked).length > 0 ? picked : undefined;
}

export function toHttpError(error: DomainError): HttpError {
  const row = ERROR_MAP[error.code];
  return new HttpError(row.status, error.code, row.message, publicDetails(error));
}
