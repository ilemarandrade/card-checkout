import { HttpError } from './http-error';
import { DomainError, DomainErrorCode } from '../../../domain/errors/domain-error';

interface ErrorRow {
  status: number;
  message: string;
}

/** One row per domain error code (catalog in docs/api/conventions.md section 2). */
const ERROR_MAP: Record<DomainErrorCode, ErrorRow> = {
  VALIDATION: { status: 400, message: 'La solicitud tiene datos inválidos.' },
  PRODUCT_NOT_FOUND: { status: 404, message: 'El producto no existe.' },
};

export function statusFor(code: DomainErrorCode): number {
  return ERROR_MAP[code].status;
}

export function toHttpError(error: DomainError): HttpError {
  const row = ERROR_MAP[error.code];
  return new HttpError(row.status, error.code, row.message);
}
