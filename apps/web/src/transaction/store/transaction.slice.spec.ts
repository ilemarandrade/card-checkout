import { createAppStore } from '@/app/store';
import { editCheckoutData, resetCheckout } from '@/checkout';
import { ApiError } from '@/shared/api/api-error';
import { newUuid } from '@/shared/lib/uuid';

import { selectCanPay, selectTransaction, submitPayment } from './transaction.slice';
import { readyState, transactionDto } from '../../../test/transaction-fixtures';
import * as api from '../api/transaction-api';

jest.mock('../api/transaction-api', () => ({ createTransaction: jest.fn() }));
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
