import type { AxiosRequestConfig } from 'axios';

import type { ApiResponse } from './api-response';
import { httpClient } from './http-client';

/** GET that returns the whole response envelope, typed. */
export async function getEnvelope<T>(
  url: string,
  config?: AxiosRequestConfig,
): Promise<ApiResponse<T>> {
  const { data } = await httpClient.get<ApiResponse<T>>(url, config);
  return data;
}
