import { createHash } from 'node:crypto';

import { Logger } from '@nestjs/common';

import { HttpPaymentGateway } from './http-payment-gateway';
import type { DomainError } from '../../shared/domain/domain-error';
import type { Result } from '../../shared/domain/result';
import type { CardPaymentInput } from '../domain/payment-gateway';

const config = {
  apiUrl: 'https://provider.test/v1',
  publicKey: 'pub_test_PUBLIC',
  privateKey: 'prv_test_PRIVATE',
  integritySecret: 'integrity_SECRET',
  timeoutMs: 5000,
};

const input: CardPaymentInput = {
  reference: 'CC-1',
  amountInCents: 11300000,
  currency: 'COP',
  customerEmail: 'ana@mail.com',
  cardToken: 'tok_test_CARD',
  installments: 3,
  acceptanceToken: 'acc_TOKEN',
  personalDataAuthToken: 'pda_TOKEN',
};

function reply(status: number, body: unknown): Response {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  return new Response(text, { status });
}

let fetchMock: jest.Mock;
let errorLog: jest.SpyInstance;

beforeEach(() => {
  fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
  errorLog = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

const gateway = (): HttpPaymentGateway => new HttpPaymentGateway(config);

function errorOf<T>(result: Result<T, DomainError>): DomainError {
  if (result.ok) throw new Error('expected err');
  return result.error;
}

function everyString(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (value && typeof value === 'object') {
    for (const item of Object.values(value)) everyString(item, out);
  }
  return out;
}

function expectNoSecrets(error: DomainError): void {
  const text = JSON.stringify(error);
  for (const secret of [
    'tok_test_CARD',
    'acc_TOKEN',
    'pda_TOKEN',
    'prv_test_PRIVATE',
    'integrity_SECRET',
  ]) {
    expect(text).not.toContain(secret);
  }
  expect(everyString(error.details).join(' ')).not.toContain('tok_test_CARD');
}

describe('HttpPaymentGateway.getAcceptance', () => {
  it('maps the merchant payload and sends no private key', async () => {
    fetchMock.mockResolvedValue(
      reply(200, {
        data: {
          presigned_acceptance: { acceptance_token: 'a1', permalink: 'https://p/a' },
          presigned_personal_data_auth: { acceptance_token: 'p1', permalink: 'https://p/p' },
        },
      }),
    );
    const result = await gateway().getAcceptance();
    expect(result).toEqual({
      ok: true,
      value: {
        acceptanceToken: 'a1',
        acceptancePermalink: 'https://p/a',
        personalDataAuthToken: 'p1',
        personalDataPermalink: 'https://p/p',
      },
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://provider.test/v1/merchants/pub_test_PUBLIC');
    expect(JSON.stringify(init.headers ?? {})).not.toContain('prv_test_PRIVATE');
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('fails when the payload lacks the acceptance data', async () => {
    fetchMock.mockResolvedValue(reply(200, { data: {} }));
    expect(errorOf(await gateway().getAcceptance()).code).toBe('PAYMENT_PROVIDER_UNAVAILABLE');
  });

  it('flags 401 as PROVIDER_CONFIG and logs an error without keys', async () => {
    fetchMock.mockResolvedValue(reply(401, { error: { type: 'AUTH' } }));
    const error = errorOf(await gateway().getAcceptance());
    expect(error.code).toBe('PAYMENT_PROVIDER_UNAVAILABLE');
    expect(error.details?.reason).toBe('PROVIDER_CONFIG');
    expect(errorLog).toHaveBeenCalledTimes(1);
    const logged = JSON.stringify(errorLog.mock.calls);
    expect(logged).not.toContain('prv_test_PRIVATE');
    expect(logged).not.toContain('pub_test_PUBLIC');
  });

  it('is unavailable without reason on 503', async () => {
    fetchMock.mockResolvedValue(reply(503, {}));
    const error = errorOf(await gateway().getAcceptance());
    expect(error.details?.reason).toBeUndefined();
  });
});

describe('HttpPaymentGateway.createCardPayment', () => {
  it('posts the contract body with the private key and returns the pending payment', async () => {
    fetchMock.mockResolvedValue(reply(201, { data: { id: 'tx-1', status: 'PENDING' } }));
    const result = await gateway().createCardPayment(input);
    expect(result).toEqual({
      ok: true,
      value: { providerTransactionId: 'tx-1', status: 'PENDING' },
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://provider.test/v1/transactions');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer prv_test_PRIVATE');
    expect(JSON.parse(String(init.body))).toEqual({
      amount_in_cents: 11300000,
      currency: 'COP',
      signature: createHash('sha256').update('CC-111300000COPintegrity_SECRET').digest('hex'),
      customer_email: 'ana@mail.com',
      reference: 'CC-1',
      acceptance_token: 'acc_TOKEN',
      accept_personal_auth: 'pda_TOKEN',
      payment_method: { type: 'CARD', token: 'tok_test_CARD', installments: 3 },
    });
  });

  it('maps an unknown provider status to ERROR', async () => {
    fetchMock.mockResolvedValue(reply(201, { data: { id: 'tx-1', status: 'NOVEL' } }));
    const result = await gateway().createCardPayment(input);
    expect(result).toEqual({ ok: true, value: { providerTransactionId: 'tx-1', status: 'ERROR' } });
  });

  it('rejects a 422 with a sanitized providerError', async () => {
    fetchMock.mockResolvedValue(
      reply(422, {
        error: {
          type: 'INPUT_VALIDATION_ERROR',
          messages: { reference: ['La referencia ya ha sido usada'] },
          token: 'tok_test_CARD',
          acceptance_token: 'acc_TOKEN',
        },
      }),
    );
    const error = errorOf(await gateway().createCardPayment(input));
    expect(error.code).toBe('PAYMENT_REJECTED');
    expect(error.details?.providerError).toEqual({
      type: 'INPUT_VALIDATION_ERROR',
      messages: { reference: ['La referencia ya ha sido usada'] },
    });
    expectNoSecrets(error);
  });

  it('rejects other 4xx such as 400 without a body error', async () => {
    fetchMock.mockResolvedValue(reply(400, {}));
    expect(errorOf(await gateway().createCardPayment(input)).code).toBe('PAYMENT_REJECTED');
  });

  it('scrubs configured secrets echoed inside provider messages', async () => {
    fetchMock.mockResolvedValue(
      reply(422, { error: { messages: { x: ['bad prv_test_PRIVATE and tok_test_CARD'] } } }),
    );
    expectNoSecrets(errorOf(await gateway().createCardPayment(input)));
  });

  it.each([401, 403, 404])('flags %i as PROVIDER_CONFIG', async (status) => {
    fetchMock.mockResolvedValue(reply(status, { error: { type: 'X' } }));
    const error = errorOf(await gateway().createCardPayment(input));
    expect(error.code).toBe('PAYMENT_PROVIDER_UNAVAILABLE');
    expect(error.details?.reason).toBe('PROVIDER_CONFIG');
    expectNoSecrets(error);
  });

  it.each([429, 500, 503, 302])(
    'is unavailable without reason on %i and calls once',
    async (status) => {
      fetchMock.mockResolvedValue(reply(status, {}));
      const error = errorOf(await gateway().createCardPayment(input));
      expect(error.code).toBe('PAYMENT_PROVIDER_UNAVAILABLE');
      expect(error.details?.reason).toBeUndefined();
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it('is unavailable on a non JSON body', async () => {
    fetchMock.mockResolvedValue(reply(201, '<html>oops</html>'));
    const error = errorOf(await gateway().createCardPayment(input));
    expect(error.code).toBe('PAYMENT_PROVIDER_UNAVAILABLE');
    expect(error.details?.reason).toBeUndefined();
  });

  it('is unavailable when the 2xx payload lacks an id', async () => {
    fetchMock.mockResolvedValue(reply(201, { data: {} }));
    expect(errorOf(await gateway().createCardPayment(input)).code).toBe(
      'PAYMENT_PROVIDER_UNAVAILABLE',
    );
  });

  it('is unavailable on a timeout and never retries', async () => {
    fetchMock.mockRejectedValue(new DOMException('timed out', 'TimeoutError'));
    const error = errorOf(await gateway().createCardPayment(input));
    expect(error.code).toBe('PAYMENT_PROVIDER_UNAVAILABLE');
    expect(error.details?.reason).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('is unavailable on a network failure', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    expect(errorOf(await gateway().createCardPayment(input)).code).toBe(
      'PAYMENT_PROVIDER_UNAVAILABLE',
    );
  });
});

describe('HttpPaymentGateway.getPayment', () => {
  it('reads the transaction with the private key', async () => {
    fetchMock.mockResolvedValue(reply(200, { data: { id: 'tx-9', status: 'APPROVED' } }));
    const result = await gateway().getPayment('tx-9');
    expect(result).toEqual({
      ok: true,
      value: { providerTransactionId: 'tx-9', status: 'APPROVED' },
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://provider.test/v1/transactions/tx-9');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer prv_test_PRIVATE');
  });

  it('encodes the id in the path', async () => {
    fetchMock.mockResolvedValue(reply(200, { data: { id: 'a/b', status: 'DECLINED' } }));
    await gateway().getPayment('a/b');
    expect((fetchMock.mock.calls[0] as [string])[0]).toBe(
      'https://provider.test/v1/transactions/a%2Fb',
    );
  });

  it('flags 401 as PROVIDER_CONFIG', async () => {
    fetchMock.mockResolvedValue(reply(401, {}));
    const error = errorOf(await gateway().getPayment('tx'));
    expect(error.code).toBe('PAYMENT_PROVIDER_UNAVAILABLE');
    expect(error.details?.reason).toBe('PROVIDER_CONFIG');
  });

  it('treats a 422 as unavailable, not rejected', async () => {
    fetchMock.mockResolvedValue(reply(422, {}));
    expect(errorOf(await gateway().getPayment('tx')).code).toBe('PAYMENT_PROVIDER_UNAVAILABLE');
  });
});

describe('HttpPaymentGateway.findPaymentByReference', () => {
  it('returns null when nothing matches', async () => {
    fetchMock.mockResolvedValue(reply(200, { data: [] }));
    expect(await gateway().findPaymentByReference('CC-1')).toEqual({ ok: true, value: null });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://provider.test/v1/transactions?reference=CC-1');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer prv_test_PRIVATE');
  });

  it('returns the first match', async () => {
    fetchMock.mockResolvedValue(
      reply(200, {
        data: [
          { id: 'tx-1', status: 'APPROVED' },
          { id: 'tx-2', status: 'DECLINED' },
        ],
      }),
    );
    expect(await gateway().findPaymentByReference('CC-1')).toEqual({
      ok: true,
      value: { providerTransactionId: 'tx-1', status: 'APPROVED' },
    });
  });

  it('is unavailable when data is not an array', async () => {
    fetchMock.mockResolvedValue(reply(200, { data: {} }));
    expect(errorOf(await gateway().findPaymentByReference('CC-1')).code).toBe(
      'PAYMENT_PROVIDER_UNAVAILABLE',
    );
  });

  it('flags 401 as PROVIDER_CONFIG', async () => {
    fetchMock.mockResolvedValue(reply(401, {}));
    const error = errorOf(await gateway().findPaymentByReference('CC-1'));
    expect(error.details?.reason).toBe('PROVIDER_CONFIG');
  });
});
