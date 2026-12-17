/** @jest-environment node */
import { proxyRequest } from './proxy';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const env = { QA_API_ORIGIN: 'https://qa.example' };

function okFetch() {
  return jest.fn(async (_url: string, _init: RequestInit) => new Response('{}', { status: 200 }));
}

function call(fetchImpl: ReturnType<typeof okFetch>, index = 0): [string, RequestInit] {
  const entry = fetchImpl.mock.calls[index];
  if (!entry) throw new Error('fetch was not called');
  return entry;
}

describe('proxyRequest', () => {
  it('forwards a GET with its query string to the QA origin', async () => {
    const fetchImpl = okFetch();
    await proxyRequest(new Request('https://web.test/api/products?x=1'), env, fetchImpl);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = call(fetchImpl);
    expect(url).toBe('https://qa.example/api/products?x=1');
    expect(init.method).toBe('GET');
    expect(init.body).toBeUndefined();
    expect(init.redirect).toBe('manual');
  });

  it('ignores a trailing slash in the configured origin', async () => {
    const fetchImpl = okFetch();
    await proxyRequest(
      new Request('https://web.test/api/health'),
      { QA_API_ORIGIN: 'https://qa.example/' },
      fetchImpl,
    );
    expect(call(fetchImpl)[0]).toBe('https://qa.example/api/health');
  });

  it('forwards a JSON POST with the same body and content type', async () => {
    const fetchImpl = okFetch();
    const body = JSON.stringify({ quantity: 2 });
    await proxyRequest(
      new Request('https://web.test/api/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
      }),
      env,
      fetchImpl,
    );
    const [, init] = call(fetchImpl);
    expect(init.method).toBe('POST');
    expect(new Headers(init.headers).get('content-type')).toBe('application/json');
    expect(await new Response(init.body).text()).toBe(body);
  });

  it('returns the origin response unchanged (409)', async () => {
    const payload = JSON.stringify({ code: 'OUT_OF_STOCK' });
    const upstream = new Response(payload, {
      status: 409,
      headers: { 'content-type': 'application/json', 'x-trace': 'abc' },
    });
    const response = await proxyRequest(
      new Request('https://web.test/api/orders', { method: 'POST', body: '{}' }),
      env,
      async () => upstream,
    );
    expect(response.status).toBe(409);
    expect(response.headers.get('content-type')).toBe('application/json');
    expect(response.headers.get('x-trace')).toBe('abc');
    expect(await response.text()).toBe(payload);
  });

  it('drops host and sets the forwarding headers', async () => {
    const fetchImpl = okFetch();
    await proxyRequest(
      new Request('https://web.test/api/health', {
        headers: {
          host: 'web.test',
          'cf-connecting-ip': '203.0.113.9',
          accept: 'application/json',
        },
      }),
      env,
      fetchImpl,
    );
    const headers = new Headers(call(fetchImpl)[1].headers);
    expect(headers.has('host')).toBe(false);
    expect(headers.get('x-forwarded-for')).toBe('203.0.113.9');
    expect(headers.get('x-forwarded-proto')).toBe('https');
    expect(headers.get('accept')).toBe('application/json');
  });

  it('omits x-forwarded-for when there is no client address', async () => {
    const fetchImpl = okFetch();
    await proxyRequest(new Request('https://web.test/api/health'), env, fetchImpl);
    expect(new Headers(call(fetchImpl)[1].headers).has('x-forwarded-for')).toBe(false);
  });

  it('answers 500 PROXY_NOT_CONFIGURED with the envelope without QA_API_ORIGIN', async () => {
    const fetchImpl = okFetch();
    const response = await proxyRequest(new Request('https://web.test/api/health'), {}, fetchImpl);
    expect(response.status).toBe(500);
    expect(response.headers.get('content-type')).toBe('application/json');
    const body = (await response.json()) as Record<string, unknown>;
    expect(body).toEqual({
      status: 500,
      meta: { traceId: expect.stringMatching(UUID) },
      code: 'PROXY_NOT_CONFIGURED',
      message: 'El servicio no está disponible en este momento.',
      data: null,
    });
    expect(Object.keys(body)).toEqual(['status', 'meta', 'code', 'message', 'data']);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('answers 502 UPSTREAM_UNAVAILABLE with the request trace id when fetch throws', async () => {
    const traceId = '6f1c2a9e-3b7d-4e2a-9c1f-8a0b5d7e4c21';
    const response = await proxyRequest(
      new Request('https://web.test/api/health', { headers: { 'x-trace-id': traceId } }),
      env,
      async () => {
        throw new Error('boom');
      },
    );
    expect(response.status).toBe(502);
    expect(response.headers.get('content-type')).toBe('application/json');
    expect(await response.json()).toEqual({
      status: 502,
      meta: { traceId },
      code: 'UPSTREAM_UNAVAILABLE',
      message: 'El servicio no está disponible en este momento.',
      data: null,
    });
  });

  it('forwards X-Trace-Id to the API, generating one when missing', async () => {
    const withId = okFetch();
    await proxyRequest(
      new Request('https://web.test/api/health', { headers: { 'x-trace-id': 'abc' } }),
      env,
      withId,
    );
    expect(new Headers(call(withId)[1].headers).get('x-trace-id')).toBe('abc');

    const without = okFetch();
    await proxyRequest(new Request('https://web.test/api/health'), env, without);
    expect(new Headers(call(without)[1].headers).get('x-trace-id')).toMatch(UUID);
  });
});
