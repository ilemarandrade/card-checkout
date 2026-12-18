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

  it.each([
    ['card_holder', 'no debe contener menos de 5 caracteres', 'holder'],
    ['number', 'El número de tarjeta es inválido. Luhn check falló.', 'number'],
    ['exp_month', 'debe tener la propiedad requerida exp_month', 'expiry'],
    ['exp_year', 'debe tener la propiedad requerida exp_year', 'expiry'],
    ['cvc', 'debe tener la propiedad requerida cvc', 'cvc'],
  ])('ties %s to its form field', async (key, text, field) => {
    reply(422, { error: { type: 'INPUT_VALIDATION_ERROR', messages: { [key]: [text] } } });
    const { issue } = await failure();
    expect(issue?.field).toBe(field);
  });

  it('keeps the provider text when it is readable', async () => {
    reply(422, {
      error: { messages: { card_holder: ['no debe contener menos de 5 caracteres'] } },
    });
    expect((await failure()).issue).toEqual({
      field: 'holder',
      message: 'no debe contener menos de 5 caracteres',
    });
  });

  it.each([
    ['number', 'debe coincidir con el patron "^\\d{12,19}$"', 'Revisa el número de la tarjeta.'],
    ['exp_month', 'debe coincidir con el patron "^\\d{2}$"', 'Revisa la fecha de vencimiento.'],
    ['cvc', 'debe coincidir con el patron "^\\d{3,4}$"', 'El CVC tiene 3 o 4 dígitos.'],
    ['card_holder', 'debe tener la propiedad requerida card_holder', 'Campo obligatorio'],
  ])('replaces the technical wording of %s with our copy', async (key, text, message) => {
    reply(422, { error: { messages: { [key]: [text] } } });
    expect((await failure()).issue?.message).toBe(message);
  });

  it('picks the first field in screen order, whatever order the provider sent', async () => {
    reply(422, {
      error: {
        messages: {
          cvc: ['debe tener la propiedad requerida cvc'],
          exp_year: ['debe coincidir con el patron "^\\d{2}$"'],
          card_holder: ['no debe contener menos de 5 caracteres'],
        },
      },
    });
    expect((await failure()).issue?.field).toBe('holder');
  });

  it('skips unknown keys, empty lists and messages that echo a card number', async () => {
    reply(422, {
      error: {
        messages: { extra: ['x'], number: [], cvc: ['4242424242424242'], exp_year: ['vencida'] },
      },
    });
    expect((await failure()).issue).toEqual({ field: 'expiry', message: 'vencida' });
  });

  it.each([
    ['no messages', { error: { type: 'UNAUTHORIZED', reason: 'x' } }],
    ['messages that are not lists', { error: { messages: { number: 'mal' } } }],
    ['only unknown keys', { error: { messages: { extra: ['x'] } } }],
    ['an empty body', null],
  ])('has no issue with %s', async (_name, body) => {
    reply(401, body);
    expect((await failure()).issue).toBeUndefined();
  });

  it('has no issue when the error body is not JSON', async () => {
    fetchMock.mockResolvedValue({ status: 500, json: () => Promise.reject(new Error('x')) });
    expect(await failure()).toMatchObject({ status: 500, issue: undefined });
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
