import { combineReducers, configureStore, type Middleware } from '@reduxjs/toolkit';

import { createAppStore, type AppDispatch } from '@/app/store';
import { ApiError } from '@/shared/api/api-error';

import {
  checkoutReducer,
  clearIdempotencyKey,
  editCheckoutData,
  setIdempotencyKey,
  fetchCheckoutConfig,
  resetCheckout,
  selectCheckout,
  selectCheckoutConfig,
  selectTokenizeStatus,
  startCheckout,
  goToStep,
  tokenizeAndSave,
} from './checkout.slice';
import { checkoutConfig as config } from '../../../test/checkout-fixtures';
import * as api from '../api/checkout-api';

jest.mock('../api/checkout-api', () => ({ getCheckoutConfig: jest.fn() }));

const card = {
  number: '4242 4242 4242 4242',
  holder: ' Ana Pérez ',
  expiry: '08/29',
  cvc: '123',
  installments: 3 as const,
};
const delivery = {
  fullName: 'Ana Pérez',
  email: 'ana@example.com',
  phone: '3001234567',
  addressLine: 'Calle 1 # 2-3',
  city: 'Bogotá',
  region: 'Cundinamarca',
  acceptTerms: true,
};

const fetchMock = jest.fn();
const getConfig = api.getCheckoutConfig as jest.Mock;

beforeEach(() => {
  fetchMock.mockReset();
  getConfig.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

function storeWithConfig() {
  const store = createAppStore();
  store.dispatch(startCheckout({ productId: 'p1', quantity: 1 }));
  getConfig.mockResolvedValue(config);
  return store.dispatch(fetchCheckoutConfig()).then(() => store);
}

describe('checkout slice', () => {
  it('startCheckout moves to PAYMENT_FORM and resetCheckout restores the initial state', () => {
    const store = createAppStore();
    expect(selectCheckout(store.getState()).step).toBe('PRODUCT');
    store.dispatch(startCheckout({ productId: 'p1', quantity: 2 }));
    expect(selectCheckout(store.getState())).toMatchObject({
      step: 'PAYMENT_FORM',
      productId: 'p1',
      quantity: 2,
    });
    store.dispatch(goToStep('SUMMARY'));
    expect(selectCheckout(store.getState()).step).toBe('SUMMARY');
    store.dispatch(resetCheckout());
    expect(selectCheckout(store.getState())).toEqual(selectCheckout(createAppStore().getState()));
  });

  it('fetchCheckoutConfig stores the config', async () => {
    const store = await storeWithConfig();
    expect(selectCheckoutConfig(store.getState())).toEqual(config);
    expect(selectCheckout(store.getState()).configStatus).toBe('succeeded');
  });

  it('fetchCheckoutConfig keeps a serialized ApiError on failure', async () => {
    const store = createAppStore();
    getConfig.mockRejectedValue(new ApiError(502, 'Caído', 'PAYMENT_PROVIDER_UNAVAILABLE', 't1'));
    await store.dispatch(fetchCheckoutConfig());
    const state = selectCheckout(store.getState());
    expect(state.configStatus).toBe('failed');
    expect(state.configError).toMatchObject({ status: 502, code: 'PAYMENT_PROVIDER_UNAVAILABLE' });
  });

  it('fetchCheckoutConfig wraps unknown errors and skips a duplicate in-flight call', async () => {
    const store = createAppStore();
    getConfig.mockRejectedValue(new Error('boom'));
    const first = store.dispatch(fetchCheckoutConfig());
    await store.dispatch(fetchCheckoutConfig());
    await first;
    expect(getConfig).toHaveBeenCalledTimes(1);
    expect(selectCheckout(store.getState()).configError?.code).toBe('UNKNOWN');
  });

  it('tokenizeAndSave stores cardMeta without the number or CVC and goes to SUMMARY', async () => {
    const store = await storeWithConfig();
    fetchMock.mockResolvedValue({
      status: 201,
      json: () => Promise.resolve({ data: { id: 'tok_1', brand: 'VISA', last_four: '4242' } }),
    });
    await store.dispatch(tokenizeAndSave({ card, delivery }));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://provider.test/v1/tokens/cards');
    expect(init.headers.Authorization).toBe('Bearer pub_test');
    expect(JSON.parse(init.body)).toMatchObject({ exp_month: '08', exp_year: '29' });
    const state = selectCheckout(store.getState());
    expect(state.step).toBe('SUMMARY');
    expect(state.cardMeta).toEqual({
      token: 'tok_1',
      brand: 'VISA',
      last4: '4242',
      holder: 'Ana Pérez',
      installments: 3,
    });
    expect(state.customer).toEqual({
      fullName: 'Ana Pérez',
      email: 'ana@example.com',
      phone: '3001234567',
    });
    expect(state.delivery).toEqual({
      addressLine: 'Calle 1 # 2-3',
      city: 'Bogotá',
      region: 'Cundinamarca',
    });
    expect(state.acceptance).toEqual({ acceptanceToken: 'acc', personalDataAuthToken: 'pda' });
    expect(selectTokenizeStatus(store.getState())).toBe('idle');
    const serialized = JSON.stringify(store.getState());
    expect(serialized).not.toContain('4242424242424242');
    expect(serialized).not.toContain('"123"');
  });

  it('falls back to the detected brand when the provider sends an unknown one', async () => {
    const store = await storeWithConfig();
    fetchMock.mockResolvedValue({
      status: 201,
      json: () => Promise.resolve({ data: { id: 't', brand: 'mastercard', last_four: '4242' } }),
    });
    await store.dispatch(tokenizeAndSave({ card, delivery }));
    expect(selectCheckout(store.getState()).cardMeta?.brand).toBe('MASTERCARD');
  });

  it.each([
    ['a 422', () => fetchMock.mockResolvedValue({ status: 422, json: () => Promise.resolve({}) })],
    ['a network error', () => fetchMock.mockRejectedValue(new TypeError('offline'))],
  ])('%s leaves the form in place with tokenizeStatus failed', async (_name, arrange) => {
    const store = await storeWithConfig();
    arrange();
    await store.dispatch(tokenizeAndSave({ card, delivery }));
    const state = selectCheckout(store.getState());
    expect(state).toMatchObject({ tokenizeStatus: 'failed', cardMeta: null, step: 'PAYMENT_FORM' });
    expect(state.customer).toBeNull();
  });

  it('stores the provider issue with its field and clears it on the next attempt', async () => {
    const store = await storeWithConfig();
    fetchMock.mockResolvedValueOnce({
      status: 422,
      json: () =>
        Promise.resolve({
          error: { messages: { card_holder: ['no debe contener menos de 5 caracteres'] } },
        }),
    });
    await store.dispatch(tokenizeAndSave({ card, delivery }));
    expect(selectCheckout(store.getState()).tokenizeError).toEqual({
      field: 'holder',
      message: 'no debe contener menos de 5 caracteres',
    });
    let resolve: (value: unknown) => void = () => undefined;
    fetchMock.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    const retry = store.dispatch(tokenizeAndSave({ card, delivery }));
    expect(selectCheckout(store.getState()).tokenizeError).toBeNull();
    resolve({ status: 422, json: () => Promise.resolve({}) });
    await retry;
    expect(selectCheckout(store.getState())).toMatchObject({
      tokenizeStatus: 'failed',
      tokenizeError: null,
    });
  });

  it('fails without calling the provider when there is no config or the expiry is invalid', async () => {
    const store = createAppStore();
    await store.dispatch(tokenizeAndSave({ card, delivery }));
    expect(selectTokenizeStatus(store.getState())).toBe('failed');
    const ready = await storeWithConfig();
    await ready.dispatch(tokenizeAndSave({ card: { ...card, expiry: 'xx' }, delivery }));
    expect(selectTokenizeStatus(ready.getState())).toBe('failed');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fails when the provider brand and the number are both unknown', async () => {
    const store = await storeWithConfig();
    fetchMock.mockResolvedValue({
      status: 201,
      json: () => Promise.resolve({ data: { id: 't', brand: 'AMEX', last_four: '0005' } }),
    });
    await store.dispatch(
      tokenizeAndSave({ card: { ...card, number: '378282246310005' }, delivery }),
    );
    expect(selectCheckout(store.getState()).cardMeta).toBeNull();
  });

  it('ignores a second tokenization while one is running', async () => {
    const store = await storeWithConfig();
    fetchMock.mockReturnValue(new Promise(() => undefined));
    void store.dispatch(tokenizeAndSave({ card, delivery }));
    await store.dispatch(tokenizeAndSave({ card, delivery }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('tokenizeAndSave actions', () => {
  async function run(arrange: () => void) {
    const actions: unknown[] = [];
    const spy: Middleware = () => (next) => (action) => {
      actions.push(action);
      return next(action);
    };
    const store = configureStore({
      reducer: combineReducers({ checkout: checkoutReducer }),
      middleware: (getDefault) => getDefault().concat(spy),
    });
    getConfig.mockResolvedValue(config);
    await (store.dispatch as unknown as AppDispatch)(fetchCheckoutConfig());
    arrange();
    const before = actions.length;
    // The thunk only reads `state.checkout`.
    await (store.dispatch as unknown as AppDispatch)(tokenizeAndSave({ card, delivery }));
    return actions.slice(before);
  }

  it.each([
    [
      'success',
      () =>
        fetchMock.mockResolvedValue({
          status: 201,
          json: () => Promise.resolve({ data: { id: 't', brand: 'VISA', last_four: '4242' } }),
        }),
    ],
    ['422', () => fetchMock.mockResolvedValue({ status: 422, json: () => Promise.resolve({}) })],
    ['network error', () => fetchMock.mockRejectedValue(new TypeError('offline'))],
  ])('no dispatched action carries the number or the CVC (%s)', async (_name, arrange) => {
    const dispatched = await run(arrange);
    expect(dispatched.length).toBeGreaterThanOrEqual(2);
    for (const action of dispatched) {
      const text = JSON.stringify(action);
      expect(text).not.toContain('4242424242424242');
      expect(text).not.toContain('4242 4242 4242 4242');
      expect(text).not.toContain('"123"');
    }
  });
});

describe('editCheckoutData', () => {
  it('goes back to PAYMENT_FORM and keeps the cardMeta', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 201,
      json: () => Promise.resolve({ data: { id: 'tok_1', brand: 'VISA', last_four: '4242' } }),
    });
    const store = await storeWithConfig();
    await store.dispatch(tokenizeAndSave({ card, delivery }));
    expect(selectCheckout(store.getState()).step).toBe('SUMMARY');
    store.dispatch(editCheckoutData());
    const state = selectCheckout(store.getState());
    expect(state.step).toBe('PAYMENT_FORM');
    expect(state.cardMeta).toMatchObject({ token: 'tok_1', last4: '4242' });
  });

  it('sets and clears the idempotency key', () => {
    const store = createAppStore();
    store.dispatch(setIdempotencyKey('k'));
    expect(selectCheckout(store.getState()).idempotencyKey).toBe('k');
    store.dispatch(clearIdempotencyKey());
    expect(selectCheckout(store.getState()).idempotencyKey).toBeNull();
  });
});

describe('idempotency key invalidation', () => {
  it('startCheckout, editCheckoutData and tokenizeSucceeded drop a kept key', async () => {
    const store = createAppStore();
    store.dispatch(setIdempotencyKey('k'));
    store.dispatch(startCheckout({ productId: 'p1', quantity: 1 }));
    expect(selectCheckout(store.getState()).idempotencyKey).toBeNull();
    store.dispatch(setIdempotencyKey('k'));
    store.dispatch(editCheckoutData());
    expect(selectCheckout(store.getState()).idempotencyKey).toBeNull();

    fetchMock.mockResolvedValue({
      ok: true,
      status: 201,
      json: () => Promise.resolve({ data: { id: 'tok_1', brand: 'VISA', last_four: '4242' } }),
    });
    const withConfig = await storeWithConfig();
    withConfig.dispatch(setIdempotencyKey('k'));
    await withConfig.dispatch(tokenizeAndSave({ card, delivery }));
    expect(selectCheckout(withConfig.getState()).idempotencyKey).toBeNull();
  });
});
