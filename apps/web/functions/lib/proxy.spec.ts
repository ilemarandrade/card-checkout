/** @jest-environment node */
import { proxyRequest } from './proxy';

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

  it('returns the origin response unchanged (409 problem+json)', async () => {
    const payload = JSON.stringify({ code: 'OUT_OF_STOCK' });
    const upstream = new Response(payload, {
      status: 409,
      headers: { 'content-type': 'application/problem+json', 'x-trace': 'abc' },
    });
    const response = await proxyRequest(
      new Request('https://web.test/api/orders', { method: 'POST', body: '{}' }),
      env,
      async () => upstream,
    );
    expect(response.status).toBe(409);
    expect(response.headers.get('content-type')).toBe('application/problem+json');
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

  it('answers 500 PROXY_NOT_CONFIGURED without QA_API_ORIGIN', async () => {
    const fetchImpl = okFetch();
    const response = await proxyRequest(new Request('https://web.test/api/health'), {}, fetchImpl);
    expect(response.status).toBe(500);
    expect(response.headers.get('content-type')).toBe('application/problem+json');
    expect(await response.json()).toMatchObject({ code: 'PROXY_NOT_CONFIGURED', status: 500 });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('answers 502 UPSTREAM_UNAVAILABLE when fetch throws', async () => {
    const response = await proxyRequest(
      new Request('https://web.test/api/health'),
      env,
      async () => {
        throw new Error('boom');
      },
    );
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ code: 'UPSTREAM_UNAVAILABLE', status: 502 });
  });
});
