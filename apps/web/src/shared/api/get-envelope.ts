import type { AxiosRequestConfig } from 'axios';

import type { ApiResponse, Pagination } from './api-response';
import { httpClient } from './http-client';

export async function getEnvelope<T>(
  url: string,
  config?: AxiosRequestConfig,
): Promise<{ data: T; pagination?: Pagination; traceId: string }> {
  const { data: body } = await httpClient.get<ApiResponse<T>>(url, config);
  const { pagination, traceId } = body.meta;
  return pagination ? { data: body.data, pagination, traceId } : { data: body.data, traceId };
}
