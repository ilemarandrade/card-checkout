import { Transaction, calculateAmounts, type TransactionProps } from './transaction';

const NOW = new Date('2026-12-17T10:00:00.000Z');
const LATER = new Date('2026-12-17T10:05:00.000Z');

function props(overrides: Partial<TransactionProps> = {}): TransactionProps {
  return {
    id: 't1',
    reference: 'ref-1',
    productId: 'p1',
    customerId: 'c1',
    quantity: 2,
    amounts: calculateAmounts(5000000, 2, 300000, 1000000),
    installments: 1,
    status: 'PENDING',
    providerTransactionId: null,
    cardBrand: 'VISA',
    cardLast4: '4242',
    idempotencyKey: 'key-1',
    requestHash: 'hash-1',
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function pending(): Transaction {
  const r = Transaction.create(props());
  if (!r.ok) throw new Error('invalid fixture');
  return r.value;
}

describe('calculateAmounts', () => {
  it('adds product, base fee and delivery fee', () => {
    expect(calculateAmounts(5000000, 2, 300000, 1000000)).toEqual({
      productInCents: 10000000,
      baseFeeInCents: 300000,
      deliveryFeeInCents: 1000000,
      totalInCents: 11300000,
    });
  });
});

describe('Transaction', () => {
  it('creates a valid transaction', () => {
    const t = pending();
    expect(t.status).toBe('PENDING');
    expect(t.amounts.totalInCents).toBe(11300000);
  });

  it.each([
    ['quantity', { quantity: 0 }],
    ['quantity', { quantity: 1.5 }],
    ['installments', { installments: 0 }],
    ['installments', { installments: 37 }],
    ['cardLast4', { cardLast4: '12' }],
    ['idempotencyKey', { idempotencyKey: '' }],
  ])('rejects invalid %s', (field, overrides) => {
    const r = Transaction.create(props(overrides));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.code).toBe('VALIDATION');
      expect(r.error.details).toEqual({ field });
    }
  });

  it('rejects amounts that are not integer cents', () => {
    const r = Transaction.create(
      props({ amounts: { ...calculateAmounts(1, 1, 1, 1), totalInCents: 1.5 } }),
    );
    expect(r.ok).toBe(false);
  });

  it('resolves from PENDING once and returns a copy', () => {
    const original = pending();
    const r = original.resolve('APPROVED', LATER);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.status).toBe('APPROVED');
    expect(r.value.updatedAt).toEqual(LATER);
    expect(original.status).toBe('PENDING');

    const again = r.value.resolve('DECLINED', LATER);
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.error.code).toBe('INVALID_TRANSITION');
  });

  it('attaches the provider id without mutating', () => {
    const original = pending();
    const updated = original.attachProviderId('prov-1');
    expect(updated.providerTransactionId).toBe('prov-1');
    expect(original.providerTransactionId).toBeNull();
    expect(updated.status).toBe('PENDING');
  });
});
