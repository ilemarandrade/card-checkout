import { AsyncLocalStorage } from 'node:async_hooks';

const storage = new AsyncLocalStorage<string>();

/** Per-request context (traceId) so any log inside a request can include it without passing it around. */
export const requestContext = {
  run<T>(traceId: string, fn: () => T): T {
    return storage.run(traceId, fn);
  },
  getTraceId(): string | undefined {
    return storage.getStore();
  },
};
