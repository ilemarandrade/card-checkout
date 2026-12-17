import { AxiosError, CanceledError, isCancel } from 'axios';

import { ApiError } from './api-error';
import { createHttpClient, httpClient } from './http-client';
import { errorEnvelope, envelope, TRACE_ID } from '../../../test/api-fixtures';
import { fakeAdapter, networkError, respond, timeoutError } from '../../../test/fake-adapter';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

type Handler = Parameters<typeof fakeAdapter>[0];

function clientWith(handler: Handler) {
  return createHttpClient({ adapter: fakeAdapter(handler) });
}

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  const error: unknown = await promise.then(
    () => {
      throw new Error('expected the request to fail');
    },
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
}

describe('createHttpClient', () => {
  it('uses the relative base url, timeout and Accept header', async () => {
    const seen = jest.fn();
    const client = clientWith((config) => {
      seen(config);
      return respond(config, 200, envelope([]));
    });
    await client.get('/products', { params: { page: 1, limit: 10 } });
    const config = seen.mock.calls[0][0];
    expect(config.baseURL).toBe('/api');
    expect(config.url).toBe('/products');
    expect(config.params).toEqual({ page: 1, limit: 10 });
    expect(config.timeout).toBe(10_000);
    expect(config.headers.get('Accept')).toBe('application/json');
    expect(config.headers.get('X-Trace-Id')).toMatch(UUID);
  });

  it('exports a shared instance', () => {
    expect(httpClient.defaults.baseURL).toBe('/api');
  });

  it('keeps the X-Trace-Id the request already carries', async () => {
    const seen = jest.fn();
    const client = clientWith((config) => {
      seen(config.headers.get('X-Trace-Id'));
      return respond(config, 200, envelope(null));
    });
    await client.get('/x', { headers: { 'X-Trace-Id': 'mine' } });
    expect(seen).toHaveBeenCalledWith('mine');
  });

  it('leaves the envelope in response.data', async () => {
    const body = envelope({ ok: true });
    const response = await clientWith((c) => respond(c, 200, body)).get('/x');
    expect(response.data).toEqual(body);
  });

  it('turns a 404 envelope into an ApiError', async () => {
    const client = clientWith((c) =>
      respond(c, 404, errorEnvelope(404, 'PRODUCT_NOT_FOUND', 'El producto no existe.')),
    );
    const error = await failure(client.get('/products/1'));
    expect(error).toMatchObject({
      status: 404,
      code: 'PRODUCT_NOT_FOUND',
      message: 'El producto no existe.',
      traceId: TRACE_ID,
      errors: [],
    });
  });

  it('keeps the validation errors', async () => {
    const errors = [{ field: 'page', message: 'page debe ser mayor o igual a 1' }];
    const client = clientWith((c) =>
      respond(
        c,
        400,
        errorEnvelope(400, 'VALIDATION', 'La solicitud tiene datos inválidos.', errors),
      ),
    );
    expect((await failure(client.get('/x'))).errors).toEqual(errors);
  });

  it('keeps data.transactionId when the error envelope carries one', async () => {
    const body = {
      ...errorEnvelope(502, 'PAYMENT_PROVIDER_UNAVAILABLE', 'No disponible.'),
      data: { transactionId: 'tx-1' },
    };
    const client = clientWith((c) => respond(c, 502, body));
    expect((await failure(client.get('/x'))).transactionId).toBe('tx-1');
  });

  it('leaves transactionId null otherwise', async () => {
    const client = clientWith((c) =>
      respond(c, 404, errorEnvelope(404, 'NOT_FOUND', 'No existe.')),
    );
    expect((await failure(client.get('/x'))).transactionId).toBeNull();
  });

  it('answers UNKNOWN for an HTML error body, using the response trace header', async () => {
    const client = clientWith((c) =>
      respond(c, 502, '<html>Bad gateway</html>', { 'x-trace-id': 'from-proxy' }),
    );
    expect(await failure(client.get('/x'))).toMatchObject({
      status: 502,
      code: 'UNKNOWN',
      message: 'No pudimos completar la solicitud.',
      traceId: 'from-proxy',
    });
  });

  it('answers UNKNOWN with the sent trace id when the error body has no header', async () => {
    const client = clientWith((c) => respond(c, 502, 'oops'));
    const error = await failure(client.get('/x', { headers: { 'X-Trace-Id': 'sent' } }));
    expect(error.traceId).toBe('sent');
  });

  it('answers NETWORK with the trace id that was sent', async () => {
    const client = clientWith((c) => {
      throw networkError(c);
    });
    const error = await failure(client.get('/x'));
    expect(error).toMatchObject({ status: 0, code: 'NETWORK' });
    expect(error.traceId).toMatch(UUID);
  });

  it('answers TIMEOUT for ECONNABORTED and ETIMEDOUT', async () => {
    const aborted = clientWith((c) => {
      throw timeoutError(c);
    });
    expect(await failure(aborted.get('/x'))).toMatchObject({ status: 0, code: 'TIMEOUT' });

    const timedOut = clientWith((c) => {
      throw new AxiosError('late', 'ETIMEDOUT', c);
    });
    expect((await failure(timedOut.get('/x'))).code).toBe('TIMEOUT');
  });

  it('does not convert a cancelled request', async () => {
    const controller = new AbortController();
    const client = createHttpClient({
      adapter: (config) =>
        new Promise((_resolve, reject) => {
          config.signal?.addEventListener?.('abort', () =>
            reject(new CanceledError(undefined, config)),
          );
        }),
    });
    const pending = client.get('/x', { signal: controller.signal });
    controller.abort();
    const error: unknown = await pending.catch((e: unknown) => e);
    expect(isCancel(error)).toBe(true);
    expect(error).not.toBeInstanceOf(ApiError);
  });

  it('answers UNKNOWN for a 200 whose body is not the envelope', async () => {
    const client = clientWith((c) => respond(c, 200, { hello: 'world' }));
    expect(await failure(client.get('/x'))).toMatchObject({ status: 200, code: 'UNKNOWN' });
  });

  it('answers UNKNOWN for a non-axios error', async () => {
    const client = clientWith(() => {
      throw new Error('boom');
    });
    expect(await failure(client.get('/x'))).toMatchObject({
      status: 0,
      code: 'UNKNOWN',
      traceId: null,
    });
  });
});
