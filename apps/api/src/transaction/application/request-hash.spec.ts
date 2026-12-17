import type { CreateTransactionInput } from './create-transaction.input';
import { requestHash } from './request-hash';

function input(overrides: Partial<CreateTransactionInput> = {}): CreateTransactionInput {
  return {
    idempotencyKey: 'key-1',
    productId: 'p1',
    quantity: 2,
    customer: { fullName: 'Ana Pérez', email: 'ana@example.com', phone: '3001234567' },
    delivery: { addressLine: 'Calle 1 # 2-3', city: 'Bogotá', region: 'Cundinamarca' },
    payment: {
      cardToken: 'tok_1',
      cardBrand: 'VISA',
      cardLast4: '4242',
      installments: 1,
      acceptanceToken: 'acc',
      personalDataAuthToken: 'pda',
    },
    ...overrides,
  };
}

describe('requestHash', () => {
  it('is a sha256 hex digest', () => {
    expect(requestHash(input())).toMatch(/^[0-9a-f]{64}$/);
  });

  it('ignores idempotencyKey and cardToken', () => {
    const base = input();
    const other = input({
      idempotencyKey: 'key-2',
      payment: { ...base.payment, cardToken: 'tok_2' },
    });
    expect(requestHash(other)).toBe(requestHash(base));
  });

  it('changes when a business field changes', () => {
    expect(requestHash(input({ quantity: 3 }))).not.toBe(requestHash(input()));
  });

  it('does not depend on key order', () => {
    const base = input();
    const reordered = {
      payment: base.payment,
      delivery: base.delivery,
      customer: base.customer,
      quantity: base.quantity,
      productId: base.productId,
      idempotencyKey: base.idempotencyKey,
    };
    expect(requestHash(reordered)).toBe(requestHash(base));
  });
});
