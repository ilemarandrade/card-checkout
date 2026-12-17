import axios, { type AxiosAdapter, type AxiosInstance } from 'axios';

import { toApiError, unwrapEnvelope, withTraceId } from './interceptors';

export function createHttpClient(options: { adapter?: AxiosAdapter } = {}): AxiosInstance {
  const client = axios.create({
    baseURL: '/api',
    timeout: 10_000,
    headers: { Accept: 'application/json' },
    ...(options.adapter ? { adapter: options.adapter } : {}),
  });
  client.interceptors.request.use(withTraceId);
  client.interceptors.response.use(unwrapEnvelope, toApiError);
  return client;
}

export const httpClient = createHttpClient();
