import { requestContext } from '../../../infrastructure/observability/request-context';
import { HttpRequest, HttpResponse } from '../http-types';
import { traceIdMiddleware } from './trace-id.middleware';

const UUID = '6f1c2a9e-3b7d-4e2a-9c1f-8a0b5d7e4c21';

function run(header?: string): {
  req: HttpRequest;
  headers: Record<string, string>;
  inside?: string;
} {
  const req: HttpRequest = {
    method: 'GET',
    url: '/',
    headers: header ? { 'x-trace-id': header } : {},
  };
  const headers: Record<string, string> = {};
  const res = { setHeader: (n: string, v: string) => (headers[n] = v) } as unknown as HttpResponse;
  const out: { req: HttpRequest; headers: Record<string, string>; inside?: string } = {
    req,
    headers,
  };
  traceIdMiddleware(req, res, () => {
    out.inside = requestContext.getTraceId();
  });
  return out;
}

describe('traceIdMiddleware', () => {
  it('respects a valid UUID header', () => {
    const { req, headers, inside } = run(UUID);
    expect(req.traceId).toBe(UUID);
    expect(headers['X-Trace-Id']).toBe(UUID);
    expect(inside).toBe(UUID);
  });

  it('generates a new id when the header is not a UUID', () => {
    const { req, headers } = run('not-a-uuid');
    expect(req.traceId).not.toBe('not-a-uuid');
    expect(req.traceId).toMatch(/^[0-9a-f-]{36}$/);
    expect(headers['X-Trace-Id']).toBe(req.traceId);
  });

  it('generates an id when the header is absent and records the start time', () => {
    const { req } = run();
    expect(req.traceId).toMatch(/^[0-9a-f-]{36}$/);
    expect(typeof req.startedAt).toBe('number');
  });
});
