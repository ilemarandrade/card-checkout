import { create, type AxiosAdapter, type AxiosInstance } from 'axios';

import { toApiError, assertEnvelope, withTraceId } from './interceptors';

export function createHttpClient(options: { adapter?: AxiosAdapter } = {}): AxiosInstance {
  const client = create({
    baseURL: '/api',
    timeout: 10_000,
    headers: { Accept: 'application/json' },
    ...(options.adapter ? { adapter: options.adapter } : {}),
  });
  client.interceptors.request.use(withTraceId);
  client.interceptors.response.use(assertEnvelope, toApiError);
  return client;
}

export const httpClient = createHttpClient();
