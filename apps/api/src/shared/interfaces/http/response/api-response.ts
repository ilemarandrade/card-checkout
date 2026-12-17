export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
}

export interface ApiErrorDetails {
  errors?: { field: string; message: string }[];
  [key: string]: unknown;
}

export interface ApiResponse<T> {
  status: number;
  meta: { traceId: string; pagination?: Pagination };
  code: string;
  message: string;
  data: T | ApiErrorDetails | null;
}

export const DEFAULT_SUCCESS_MESSAGE = 'Solicitud ejecutada correctamente.';

export interface SuccessOptions {
  code?: string;
  message?: string;
  pagination?: Pagination;
}

export function success<T>(
  status: number,
  traceId: string,
  data: T,
  options: SuccessOptions = {},
): ApiResponse<T> {
  const meta: ApiResponse<T>['meta'] = options.pagination
    ? { traceId, pagination: options.pagination }
    : { traceId };
  return {
    status,
    meta,
    code: options.code ?? 'OK',
    message: options.message ?? DEFAULT_SUCCESS_MESSAGE,
    data,
  };
}

export function failure(
  status: number,
  traceId: string,
  code: string,
  message: string,
  details?: ApiErrorDetails,
): ApiResponse<never> {
  return { status, meta: { traceId }, code, message, data: details ?? null };
}
