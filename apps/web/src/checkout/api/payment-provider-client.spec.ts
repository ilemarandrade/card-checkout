import { httpClient } from '@/shared/api/http-client';

import { tokenizeCard, TokenizationError } from './payment-provider-client';

const input = {
  number: '4242424242424242',
  cvc: '123',
  expMonth: '08',
  expYear: '29',
  cardHolder: 'Ana Pérez',
};

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

const reply = (status: number, body: unknown) =>
  fetchMock.mockResolvedValue({ status, json: () => Promise.resolve(body) });

const failure = (): Promise<TokenizationError> =>
  tokenizeCard(input).then(
    () => {
      throw new Error('expected failure');
    },
    (e: unknown) => e as TokenizationError,
  );

describe('tokenizeCard', () => {
  it('posts to the provider with the public key and returns the token', async () => {
    const spies = ['get', 'post', 'request'].map((m) =>
      jest.spyOn(httpClient, m as 'get').mockImplementation(),
    );
    reply(201, { data: { id: 'tok_1', brand: 'VISA', last_four: '4242' } });
    expect(await tokenizeCard(input)).toEqual({ token: 'tok_1', brand: 'VISA', last4: '4242' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://provider.test/v1/tokens/cards');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer pub_test');
    expect(JSON.parse(init.body)).toEqual({
      number: '4242424242424242',
      cvc: '123',
      exp_month: '08',
      exp_year: '29',
      card_holder: 'Ana Pérez',
    });
    spies.forEach((spy) => {
      expect(spy).not.toHaveBeenCalled();
      spy.mockRestore();
    });
  });

  it('fails on a non-201 status without leaking the card', async () => {
    reply(422, { error: { messages: { number: ['4242424242424242'] } } });
    const error = await failure();
    expect(error).toBeInstanceOf(TokenizationError);
    expect(error.status).toBe(422);
    expect(error.message).not.toMatch(/4242|123/);
  });

  it('fails on a network error', async () => {
    fetchMock.mockRejectedValue(new TypeError('failed 4242424242424242'));
    const error = await failure();
    expect(error).toMatchObject({ name: 'TokenizationError', status: 0 });
    expect(error.message).not.toMatch(/4242/);
  });

  it('fails on a body that is not JSON or lacks fields', async () => {
    fetchMock.mockResolvedValue({ status: 201, json: () => Promise.reject(new Error('x')) });
    expect(await failure()).toBeInstanceOf(TokenizationError);
    reply(201, { data: { id: 'tok_1' } });
    expect(await failure()).toBeInstanceOf(TokenizationError);
    reply(201, {});
    expect(await failure()).toBeInstanceOf(TokenizationError);
  });
});
