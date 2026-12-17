import {
  customerNotFound,
  deliveryNotFound,
  idempotencyConflict,
  idempotencyKeyTaken,
  invalidTransition,
  outOfStock,
  productNotFound,
  transactionNotFound,
  validationError,
} from './domain-error';

describe('domain errors', () => {
  it('validationError con y sin details', () => {
    expect(validationError('bad')).toEqual({ code: 'VALIDATION', message: 'bad' });
    expect(validationError('bad', { a: 1 })).toEqual({
      code: 'VALIDATION',
      message: 'bad',
      details: { a: 1 },
    });
  });

  it('productNotFound', () => {
    expect(productNotFound('abc')).toEqual({
      code: 'PRODUCT_NOT_FOUND',
      message: 'Product abc not found',
      details: { productId: 'abc' },
    });
  });

  it('outOfStock', () => {
    expect(outOfStock('p1', 3, 1)).toEqual({
      code: 'OUT_OF_STOCK',
      message: 'Product p1 has 1 units, 3 requested',
      details: { productId: 'p1', requested: 3, available: 1 },
    });
  });

  it('idempotencyConflict', () => {
    expect(idempotencyConflict('k1')).toEqual({
      code: 'IDEMPOTENCY_CONFLICT',
      message: 'Idempotency key k1 was already used with a different request',
      details: { idempotencyKey: 'k1' },
    });
  });

  it('idempotencyKeyTaken', () => {
    expect(idempotencyKeyTaken('k1')).toEqual({
      code: 'IDEMPOTENCY_KEY_TAKEN',
      message: 'Idempotency key k1 was taken by a concurrent request',
      details: { idempotencyKey: 'k1' },
    });
  });

  it('invalidTransition', () => {
    expect(invalidTransition('Transaction', 'APPROVED', 'DECLINED')).toEqual({
      code: 'INVALID_TRANSITION',
      message: 'Transaction cannot move from APPROVED to DECLINED',
      details: { entity: 'Transaction', from: 'APPROVED', to: 'DECLINED' },
    });
  });

  it('not found factories', () => {
    expect(transactionNotFound('t')).toEqual({
      code: 'TRANSACTION_NOT_FOUND',
      message: 'Transaction t not found',
      details: { transactionId: 't' },
    });
    expect(customerNotFound('c')).toEqual({
      code: 'CUSTOMER_NOT_FOUND',
      message: 'Customer c not found',
      details: { customerId: 'c' },
    });
    expect(deliveryNotFound('d')).toEqual({
      code: 'DELIVERY_NOT_FOUND',
      message: 'Delivery d not found',
      details: { deliveryId: 'd' },
    });
  });
});
