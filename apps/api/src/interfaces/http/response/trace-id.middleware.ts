import { randomUUID } from 'node:crypto';

import { requestContext } from '../../../infrastructure/observability/request-context';
import { HttpRequest, HttpResponse } from '../http-types';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Assigns the request traceId (respecting a valid `X-Trace-Id`), exposes it and opens the context. */
export function traceIdMiddleware(req: HttpRequest, res: HttpResponse, next: () => void): void {
  const incoming = req.headers['x-trace-id'];
  const traceId =
    typeof incoming === 'string' && UUID_PATTERN.test(incoming) ? incoming : randomUUID();
  req.traceId = traceId;
  req.startedAt = Date.now();
  res.setHeader('X-Trace-Id', traceId);
  requestContext.run(traceId, next);
}
