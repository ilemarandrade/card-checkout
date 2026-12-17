import { createAppStore } from '@/app/store';
import { editCheckoutData, resetCheckout } from '@/checkout';
import { ApiError } from '@/shared/api/api-error';
import { newUuid } from '@/shared/lib/uuid';

import {
  backToProduct,
  chooseAnotherCard,
  pollTransaction,
  resetTransaction,
  selectCanPay,
  selectTransaction,
  submitPayment,
} from './transaction.slice';
import { envelope } from '../../../test/api-fixtures';
import { respond, useFakeAdapter } from '../../../test/fake-adapter';
import { readyState, transactionDto } from '../../../test/transaction-fixtures';
import * as api from '../api/transaction-api';

// Same key as `app/persistence` (importing it here would reorder the module cycle).
const STORAGE_KEY = 'cc:checkout:v1';

jest.mock('../api/transaction-api', () => ({
  createTransaction: jest.fn(),
  getTransaction: jest.fn(),
}));
jest.mock('@/shared/lib/uuid', () => ({ newUuid: jest.fn() }));

const create = api.createTransaction as jest.Mock;
const uuid = newUuid as jest.Mock;

function ready() {
  return createAppStore(readyState());
}

beforeEach(() => {
  create.mockReset();
  uuid.mockReset().mockReturnValueOnce('key-1').mockReturnValue('key-other');
});

describe('submitPayment', () => {
  it('sends the same Idempotency-Key when retrying after a network error', async () => {
    create
      .mockRejectedValueOnce(new ApiError(0, 'Sin conexión.', 'NETWORK', null))
      .mockResolvedValueOnce({ kind: 'created', transaction: transactionDto });
    const store = ready();
    await store.dispatch(submitPayment());
    expect(selectTransaction(store.getState()).error?.code).toBe('NETWORK');
    expect(store.getState().checkout.idempotencyKey).toBe('key-1');
    await store.dispatch(submitPayment());
    expect(create.mock.calls.map((call) => call[1])).toEqual(['key-1', 'key-1']);
  });

  it('uses a new key after the user edits the order following a retryable error', async () => {
    create
      .mockRejectedValueOnce(new ApiError(0, 'Sin conexión.', 'NETWORK', null))
      .mockResolvedValueOnce({ kind: 'created', transaction: transactionDto });
    const store = ready();
    await store.dispatch(submitPayment());
    expect(store.getState().checkout.idempotencyKey).toBe('key-1');
    store.dispatch(editCheckoutData());
    expect(store.getState().checkout.idempotencyKey).toBeNull();
    await store.dispatch(submitPayment());
    expect(create.mock.calls.map((call) => call[1])).toEqual(['key-1', 'key-other']);
  });

  it('resetCheckout also resets the transaction', async () => {
    create.mockResolvedValue({ kind: 'created', transaction: transactionDto });
    const store = ready();
    await store.dispatch(submitPayment());
    expect(store.getState().transaction.id).toBe('tx-1');
    store.dispatch(resetCheckout());
    expect(store.getState().transaction).toEqual({
      id: null,
      status: 'IDLE',
      reference: null,
      error: null,
      submitting: false,
      totalInCents: null,
      createdAt: null,
      polling: false,
      pollingTimedOut: false,
    });
  });

  it('builds the body from checkout without the card number or the CVC', async () => {
    create.mockResolvedValue({ kind: 'created', transaction: transactionDto });
    await ready().dispatch(submitPayment());
    expect(create.mock.calls[0][0]).toEqual({
      productId: 'p1',
      quantity: 2,
      customer: { fullName: 'Ana Pérez', email: 'ana@example.com', phone: '3001234567' },
      delivery: { addressLine: 'Calle 1 # 2-3', city: 'Bogotá', region: 'Cundinamarca' },
      payment: {
        cardToken: 'tok_1',
        cardBrand: 'VISA',
        cardLast4: '4242',
        cardHolder: 'Ana Pérez',
        installments: 3,
        acceptanceToken: 'acc',
        personalDataAuthToken: 'pda',
      },
    });
  });

  it.each([['created'], ['replayed']])(
    'on %s stores the transaction, clears the key and goes to RESULT',
    async (kind) => {
      create.mockResolvedValue({ kind, transaction: transactionDto });
      const store = ready();
      await store.dispatch(submitPayment());
      expect(store.getState().transaction).toEqual({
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
      expect(store.getState().checkout).toMatchObject({ step: 'RESULT', idempotencyKey: null });
    },
  );

  it('a pending-unknown (502) leaves PENDING with the id and goes to RESULT', async () => {
    create.mockResolvedValue({ kind: 'pending-unknown', transactionId: 'tx-9' });
    const store = ready();
    await store.dispatch(submitPayment());
    expect(store.getState().transaction).toMatchObject({
      id: 'tx-9',
      status: 'PENDING',
      reference: null,
    });
    expect(store.getState().checkout).toMatchObject({ step: 'RESULT', idempotencyKey: null });
  });

  it('a rejected (422) leaves ERROR with the id', async () => {
    create.mockResolvedValue({ kind: 'rejected', transactionId: 'tx-8' });
    const store = ready();
    await store.dispatch(submitPayment());
    expect(store.getState().transaction).toMatchObject({ id: 'tx-8', status: 'ERROR' });
    expect(store.getState().checkout.idempotencyKey).toBeNull();
  });

  it('keeps the key and the step on a 409 OUT_OF_STOCK', async () => {
    create.mockRejectedValue(new ApiError(409, 'Sin stock.', 'OUT_OF_STOCK', 't1'));
    const store = ready();
    await store.dispatch(submitPayment());
    expect(selectTransaction(store.getState())).toMatchObject({
      error: { code: 'OUT_OF_STOCK' },
      submitting: false,
      id: null,
    });
    expect(store.getState().checkout).toMatchObject({ idempotencyKey: 'key-1', step: 'SUMMARY' });
  });

  it('serializes a non-ApiError failure as UNKNOWN', async () => {
    create.mockRejectedValue(new Error('boom'));
    const store = ready();
    await store.dispatch(submitPayment());
    expect(selectTransaction(store.getState()).error?.code).toBe('UNKNOWN');
  });

  it('flags submitting while in flight and ignores a second call', async () => {
    let finish: (value: unknown) => void = () => undefined;
    create.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const store = ready();
    const first = store.dispatch(submitPayment());
    expect(selectTransaction(store.getState()).submitting).toBe(true);
    expect(selectCanPay(store.getState())).toBe(false);
    await store.dispatch(submitPayment());
    expect(create).toHaveBeenCalledTimes(1);
    finish({ kind: 'created', transaction: transactionDto });
    await first;
    expect(selectTransaction(store.getState()).submitting).toBe(false);
  });

  it('fails without calling the API when the checkout is incomplete', async () => {
    const store = createAppStore({
      ...readyState(),
      checkout: { ...readyState().checkout, cardMeta: null },
    });
    await store.dispatch(submitPayment());
    expect(create).not.toHaveBeenCalled();
    expect(selectTransaction(store.getState()).error?.code).toBe('INCOMPLETE_CHECKOUT');
  });

  it('never puts card data in the state', async () => {
    create.mockResolvedValue({ kind: 'created', transaction: transactionDto });
    const store = ready();
    await store.dispatch(submitPayment());
    const json = JSON.stringify(store.getState());
    expect(json).not.toContain('4242424242424242');
    expect(json).not.toContain('cvc');
  });
});

describe('selectCanPay', () => {
  it('is true with card, product and config', () => {
    expect(selectCanPay(ready().getState())).toBe(true);
  });

  it('is false without the card, the config or the product', () => {
    const base = readyState();
    const without = (patch: object, catalog = base.catalog) =>
      createAppStore({ catalog, checkout: { ...base.checkout, ...patch } }).getState();
    expect(selectCanPay(without({ cardMeta: null }))).toBe(false);
    expect(selectCanPay(without({ config: null }))).toBe(false);
    expect(selectCanPay(without({ productId: null }))).toBe(false);
    expect(selectCanPay(without({}, { ...base.catalog, items: [] }))).toBe(false);
  });
});

describe('pollTransaction', () => {
  const get = api.getTransaction as jest.Mock;
  const view = (status: api.TransactionStatus) => ({ ...transactionDto, status });

  function pendingStore() {
    return createAppStore({
      ...readyState(),
      checkout: { ...readyState().checkout, step: 'RESULT' },
      transaction: {
        ...createAppStore().getState().transaction,
        id: 'tx-1',
        status: 'PENDING',
      },
    });
  }

  beforeEach(() => {
    jest.useFakeTimers();
    get.mockReset();
  });
  afterEach(() => jest.useRealTimers());

  it('PENDING, PENDING, APPROVED stores the final data and stops asking', async () => {
    get
      .mockResolvedValueOnce(view('PENDING'))
      .mockResolvedValueOnce(view('PENDING'))
      .mockResolvedValue(view('APPROVED'));
    const store = pendingStore();
    const done = store.dispatch(pollTransaction('tx-1'));
    await jest.advanceTimersByTimeAsync(10_000);
    await done;
    expect(get).toHaveBeenCalledTimes(3);
    expect(selectTransaction(store.getState())).toMatchObject({
      status: 'APPROVED',
      reference: 'REF-1',
      totalInCents: 11300000,
      createdAt: '2026-12-17T10:00:00.000Z',
      pollingTimedOut: false,
      polling: false,
    });
  });

  it('flags pollingTimedOut after 60 s of PENDING and stops asking', async () => {
    get.mockResolvedValue(view('PENDING'));
    const store = pendingStore();
    const done = store.dispatch(pollTransaction('tx-1'));
    await jest.advanceTimersByTimeAsync(70_000);
    await done;
    const calls = get.mock.calls.length;
    expect(calls).toBe(31);
    expect(selectTransaction(store.getState())).toMatchObject({
      status: 'PENDING',
      pollingTimedOut: true,
      polling: false,
    });
    await jest.advanceTimersByTimeAsync(10_000);
    expect(get).toHaveBeenCalledTimes(calls);
  });

  it('retries a network error on the next cycle', async () => {
    get
      .mockRejectedValueOnce(new ApiError(0, 'Sin conexión.', 'NETWORK', null))
      .mockResolvedValue(view('DECLINED'));
    const store = pendingStore();
    const done = store.dispatch(pollTransaction('tx-1'));
    await jest.advanceTimersByTimeAsync(4_000);
    await done;
    expect(get).toHaveBeenCalledTimes(2);
    expect(selectTransaction(store.getState()).status).toBe('DECLINED');
  });

  it('does not start a second loop while one is running', async () => {
    get.mockResolvedValue(view('APPROVED'));
    const store = pendingStore();
    const first = store.dispatch(pollTransaction('tx-1'));
    const second = store.dispatch(pollTransaction('tx-1'));
    await jest.advanceTimersByTimeAsync(5_000);
    await Promise.all([first, second]);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('stops without touching the state when the transaction changes', async () => {
    get.mockResolvedValue(view('PENDING'));
    const store = pendingStore();
    const done = store.dispatch(pollTransaction('tx-1'));
    await jest.advanceTimersByTimeAsync(2_000);
    store.dispatch(resetTransaction());
    await jest.advanceTimersByTimeAsync(10_000);
    await done;
    expect(get).toHaveBeenCalledTimes(2);
    expect(selectTransaction(store.getState()).id).toBeNull();
    expect(selectTransaction(store.getState()).polling).toBe(false);
  });
});

describe('backToProduct', () => {
  const handler = jest.fn();
  useFakeAdapter(handler);

  function resultStore(status: api.TransactionStatus) {
    const base = readyState();
    return createAppStore({
      ...base,
      checkout: { ...base.checkout, step: 'RESULT' },
      transaction: {
        ...createAppStore().getState().transaction,
        id: 'tx-1',
        status,
      },
    });
  }

  beforeEach(() => {
    localStorage.clear();
    handler.mockReset().mockImplementation((config) => respond(config, 200, envelope([])));
  });

  it('after APPROVED turns the toast on, empties the checkout, clears storage and reloads products', async () => {
    const store = resultStore('APPROVED');
    localStorage.setItem(STORAGE_KEY, '{}');
    await store.dispatch(backToProduct());
    const state = store.getState();
    expect(state.catalog.purchaseToast).toBe(true);
    expect(state.checkout).toEqual(createAppStore().getState().checkout);
    expect(state.transaction.id).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0][0].url).toBe('/products');
    expect(handler.mock.calls[0][0].params).toMatchObject({ page: 1 });
  });

  it('after DECLINED leaves the toast off', async () => {
    const store = resultStore('DECLINED');
    await store.dispatch(backToProduct());
    expect(store.getState().catalog.purchaseToast).toBe(false);
    expect(store.getState().transaction.id).toBeNull();
    expect(handler).toHaveBeenCalledTimes(1);
  });
});

describe('chooseAnotherCard', () => {
  it('clears the transaction and goes back to the payment form', () => {
    const base = readyState();
    const store = createAppStore({
      ...base,
      checkout: { ...base.checkout, step: 'RESULT' },
      transaction: { ...createAppStore().getState().transaction, id: 'tx-1', status: 'DECLINED' },
    });
    store.dispatch(chooseAnotherCard());
    expect(store.getState().checkout.step).toBe('PAYMENT_FORM');
    expect(store.getState().transaction.id).toBeNull();
    expect(store.getState().checkout.cardMeta).not.toBeNull();
  });
});
