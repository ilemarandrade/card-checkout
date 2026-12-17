import {
  isAxiosError,
  isCancel,
  type AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';

import { ApiError } from './api-error';
import type { ApiErrorDetails, ApiResponse } from './api-response';

const TRACE_HEADER = 'X-Trace-Id';
const GENERIC_MESSAGE = 'No pudimos completar la solicitud.';
const TIMEOUT_MESSAGE = 'La solicitud tardó demasiado. Intenta de nuevo.';
const NETWORK_MESSAGE = 'Sin conexión. Revisa tu internet e intenta de nuevo.';

function isEnvelope(body: unknown): body is ApiResponse<unknown> {
  if (typeof body !== 'object' || body === null) return false;
  const candidate = body as Record<string, unknown>;
  const meta = candidate['meta'];
  return (
    typeof candidate['status'] === 'number' &&
    typeof candidate['code'] === 'string' &&
    typeof candidate['message'] === 'string' &&
    'data' in candidate &&
    typeof meta === 'object' &&
    meta !== null &&
    typeof (meta as Record<string, unknown>)['traceId'] === 'string'
  );
}

/** Request interceptor: adds `X-Trace-Id` unless the request already has one. */
export function withTraceId(config: InternalAxiosRequestConfig): InternalAxiosRequestConfig {
  if (!config.headers.has(TRACE_HEADER)) {
    config.headers.set(TRACE_HEADER, crypto.randomUUID());
  }
  return config;
}

/** Success interceptor: rejects any 2xx whose body is not the envelope; the body is left untouched. */
export function assertEnvelope(response: AxiosResponse): AxiosResponse {
  if (!isEnvelope(response.data)) {
    throw new ApiError(
      response.status,
      GENERIC_MESSAGE,
      'UNKNOWN',
      headerTraceId(response.headers) ?? headerTraceId(response.config.headers),
    );
  }
  return response;
}

function headerTraceId(headers: unknown): string | null {
  if (!headers) return null;
  const value =
    typeof (headers as { get?: unknown }).get === 'function'
      ? (headers as { get(name: string): unknown }).get(TRACE_HEADER)
      : (headers as Record<string, unknown>)['x-trace-id'];
  return typeof value === 'string' && value !== '' ? value : null;
}

/** Error interceptor: every failure becomes an `ApiError`; cancellations pass through. */
export function toApiError(error: unknown): never {
  if (error instanceof ApiError || isCancel(error)) throw error;
  if (!isAxiosError(error)) {
    throw new ApiError(0, GENERIC_MESSAGE, 'UNKNOWN', null);
  }
  const axiosError: AxiosError = error;
  const sentTraceId = headerTraceId(axiosError.config?.headers);
  const { response } = axiosError;

  if (response) {
    if (isEnvelope(response.data)) {
      const { status, message, code, meta, data } = response.data;
      const details = data as ApiErrorDetails | null;
      throw new ApiError(
        status,
        message,
        code,
        meta.traceId,
        details?.errors ?? [],
        typeof details?.transactionId === 'string' ? details.transactionId : null,
      );
    }
    throw new ApiError(
      response.status,
      GENERIC_MESSAGE,
      'UNKNOWN',
      headerTraceId(response.headers) ?? sentTraceId,
    );
  }
  if (axiosError.code === 'ECONNABORTED' || axiosError.code === 'ETIMEDOUT') {
    throw new ApiError(0, TIMEOUT_MESSAGE, 'TIMEOUT', sentTraceId);
  }
  throw new ApiError(0, NETWORK_MESSAGE, 'NETWORK', sentTraceId);
}
