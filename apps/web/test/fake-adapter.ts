import {
  AxiosError,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';

import { httpClient } from '@/shared/api/http-client';

type Handler = (config: InternalAxiosRequestConfig) => Promise<AxiosResponse> | AxiosResponse;

export function networkError(config?: InternalAxiosRequestConfig): AxiosError {
  return new AxiosError('Network Error', 'ERR_NETWORK', config);
}

export function timeoutError(config?: InternalAxiosRequestConfig): AxiosError {
  return new AxiosError('timeout of 10000ms exceeded', 'ECONNABORTED', config);
}

/** Builds an adapter response for `config` (validateStatus is applied like axios does). */
export function respond(
  config: InternalAxiosRequestConfig,
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): AxiosResponse {
  return { data: body, status, statusText: String(status), headers, config };
}

/** Adapter that answers with `handler` and rejects non-2xx like axios's real adapters. */
export function fakeAdapter(handler: Handler): AxiosAdapter {
  return async (config) => {
    const response = await handler(config);
    if (config.validateStatus && !config.validateStatus(response.status)) {
      throw new AxiosError(
        `Request failed with status code ${response.status}`,
        response.status >= 500 ? 'ERR_BAD_RESPONSE' : 'ERR_BAD_REQUEST',
        config,
        null,
        response,
      );
    }
    return response;
  };
}

/**
 * Replaces the shared client's adapter for each test of the enclosing `describe`
 * and restores it afterwards. Call it at describe level; `handler` may be a `jest.fn`.
 */
export function useFakeAdapter(handler: Handler): void {
  const original = httpClient.defaults.adapter;
  beforeEach(() => {
    httpClient.defaults.adapter = fakeAdapter(handler);
  });
  afterEach(() => {
    httpClient.defaults.adapter = original;
  });
}
