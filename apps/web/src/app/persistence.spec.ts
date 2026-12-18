import { createAppStore } from '@/app/store';
import { goToStep, resetCheckout, startCheckout, tokenizeAndSave } from '@/checkout';
import * as api from '@/checkout/api/checkout-api';
import { fetchCheckoutConfig } from '@/checkout/store/checkout.slice';
import { resetTransaction, submitPayment } from '@/transaction';
import { createTransaction } from '@/transaction/api/transaction-api';

import { loadPersistedState, selectPersistable, STORAGE_KEY } from './persistence';
import { checkoutConfig as config } from '../../test/checkout-fixtures';
import { readyState, transactionDto } from '../../test/transaction-fixtures';

jest.mock('@/transaction/api/transaction-api', () => ({ createTransaction: jest.fn() }));
jest.mock('@/checkout/api/checkout-api', () => ({ getCheckoutConfig: jest.fn() }));

const card = {
  number: '4242 4242 4242 4242',
  holder: 'Ana Pérez',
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

function keysOf(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(keysOf);
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => [k, ...keysOf(v)]);
  }
  return [];
}

describe('persistence', () => {
  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ data: { id: 'tok_1', brand: 'VISA', last_four: '4242' } }),
    }) as unknown as typeof fetch;
  });

  it('persists last4 after tokenizeAndSave and never number, cvc or expiry', async () => {
    (api.getCheckoutConfig as jest.Mock).mockResolvedValue(config);
    const store = createAppStore();
    store.dispatch(startCheckout({ productId: 'p1', quantity: 1 }));
    await store.dispatch(fetchCheckoutConfig());
    expect(await store.dispatch(tokenizeAndSave({ card, delivery }))).toBe(true);

    const raw = window.localStorage.getItem(STORAGE_KEY)!;
    const parsed = JSON.parse(raw);
    expect(parsed.state.checkout.cardMeta.last4).toBe('4242');
    const keys = keysOf(parsed);
    expect(keys).not.toEqual(expect.arrayContaining(['number']));
    expect(keys).not.toContain('cvc');
    expect(keys).not.toContain('expiry');
    expect(raw).not.toContain('4242424242424242');
    expect(parsed.state.checkout).not.toHaveProperty('config');
    expect(parsed.state.checkout).not.toHaveProperty('configStatus');
    expect(parsed.state.checkout).not.toHaveProperty('tokenizeStatus');
  });

  it('selectPersistable only returns the whitelist', () => {
    const state = createAppStore().getState();
    expect(Object.keys(selectPersistable(state).checkout).sort()).toEqual(
      [
        'acceptance',
        'cardMeta',
        'customer',
        'delivery',
        'idempotencyKey',
        'productId',
        'quantity',
        'step',
      ].sort(),
    );
  });

  it('persists transaction id, status, reference, total and creation date but not submitting or error', async () => {
    const store = createAppStore({
      ...readyState(),
    });
    (createTransaction as jest.Mock).mockResolvedValue({
      kind: 'created',
      transaction: transactionDto,
    });
    await store.dispatch(submitPayment());
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY)!);
    expect(parsed.state.transaction).toEqual({
      id: 'tx-1',
      status: 'PENDING',
      reference: 'REF-1',
      totalInCents: 11300000,
      createdAt: '2026-12-17T10:00:00.000Z',
    });
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toMatch(
      /cvc|cardNumber|4242424242424242/i,
    );
    expect(Object.keys(selectPersistable(store.getState()).transaction).sort()).toEqual([
      'createdAt',
      'id',
      'reference',
      'status',
      'totalInCents',
    ]);
    const reloaded = createAppStore(loadPersistedState());
    expect(reloaded.getState().transaction).toEqual({
      id: 'tx-1',
      status: 'PENDING',
      reference: 'REF-1',
      error: null,
      submitting: false,
      totalInCents: 11300000,
      createdAt: '2026-12-17T10:00:00.000Z',
      polling: false,
      pollingTimedOut: false,
    });
  });

  it('resetTransaction removes the key', () => {
    const store = createAppStore();
    store.dispatch(startCheckout({ productId: 'p1', quantity: 1 }));
    store.dispatch(resetTransaction());
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('returns undefined when nothing is stored', () => {
    expect(loadPersistedState()).toBeUndefined();
  });

  it.each([['{not json'], [JSON.stringify({ version: 99, state: {} })], ['null']])(
    'returns undefined and removes the key for %s',
    (raw) => {
      window.localStorage.setItem(STORAGE_KEY, raw);
      expect(loadPersistedState()).toBeUndefined();
      expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    },
  );

  it('rehydrates the persisted checkout into a new store', () => {
    const a = createAppStore();
    a.dispatch(startCheckout({ productId: 'p9', quantity: 2 }));
    a.dispatch(goToStep('SUMMARY'));
    const loaded = loadPersistedState();
    const b = createAppStore(loaded);
    expect(b.getState().checkout).toMatchObject({
      step: 'SUMMARY',
      productId: 'p9',
      quantity: 2,
      configStatus: 'idle',
      tokenizeStatus: 'idle',
      tokenizeError: null,
    });
  });

  it('rehydrates a stored partial checkout over defaults', () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        state: {
          checkout: {
            step: 'PAYMENT_FORM',
            delivery: { addressLine: 'x', city: 'y', region: 'z' },
          },
        },
      }),
    );
    const store = createAppStore(loadPersistedState());
    expect(store.getState().checkout).toMatchObject({
      step: 'PAYMENT_FORM',
      delivery: { addressLine: 'x', city: 'y', region: 'z' },
      quantity: 1,
    });
  });

  it('resetCheckout removes the key', () => {
    const store = createAppStore();
    store.dispatch(startCheckout({ productId: 'p1', quantity: 1 }));
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();
    store.dispatch(resetCheckout());
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('does not throw when storage is unavailable', () => {
    const spy = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    const store = createAppStore();
    expect(() => store.dispatch(startCheckout({ productId: 'p1', quantity: 1 }))).not.toThrow();
    spy.mockRestore();
  });
});
