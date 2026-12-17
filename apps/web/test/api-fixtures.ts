import type { ApiResponse, Pagination } from '@/shared/api/api-response';

export const TRACE_ID = '6f1c2a9e-3b7d-4e2a-9c1f-8a0b5d7e4c21';

export function envelope<T>(
  data: T,
  options: { status?: number; pagination?: Pagination; message?: string } = {},
): ApiResponse<T> {
  const { status = 200, pagination, message = 'Solicitud ejecutada correctamente.' } = options;
  return {
    status,
    meta: pagination ? { traceId: TRACE_ID, pagination } : { traceId: TRACE_ID },
    code: status === 201 ? 'CREATED' : 'OK',
    message,
    data,
  };
}

export function errorEnvelope(
  status: number,
  code: string,
  message: string,
  errors?: { field: string; message: string }[],
): ApiResponse<{ errors: { field: string; message: string }[] } | null> {
  return {
    status,
    meta: { traceId: TRACE_ID },
    code,
    message,
    data: errors ? { errors } : null,
  };
}
