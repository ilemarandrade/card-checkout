import { toDomainTransaction, toPersistenceTransaction } from './transaction.mapper';
import { Transaction, calculateAmounts } from '../domain/transaction';

function build(): Transaction {
  const result = Transaction.create({
    id: '0f8b6d4e-1a2b-4c3d-8e9f-000000000001',
    reference: 'ref-1',
    productId: '0f8b6d4e-1a2b-4c3d-8e9f-000000000002',
    customerId: '0f8b6d4e-1a2b-4c3d-8e9f-000000000003',
    quantity: 2,
    amounts: calculateAmounts(5000000, 2, 300000, 1000000),
    installments: 12,
    status: 'APPROVED',
    providerTransactionId: 'prov-1',
    cardBrand: 'MASTERCARD',
    cardLast4: '4242',
    idempotencyKey: 'key-1',
    requestHash: 'hash-1',
    createdAt: new Date('2026-12-17T10:00:00.000Z'),
    updatedAt: new Date('2026-12-17T10:05:00.000Z'),
  });
  if (!result.ok) throw new Error('invalid fixture');
  return result.value;
}

describe('transaction mapper', () => {
  it('round-trips a Transaction without losing fields', () => {
    const original = build();
    const row = toPersistenceTransaction(original);
    expect(row.productAmountInCents).toBe(10000000);
    expect(row.totalInCents).toBe(11300000);
    expect(toDomainTransaction(row)).toEqual(original);
  });

  it('keeps a null providerTransactionId', () => {
    const row = { ...toPersistenceTransaction(build()), providerTransactionId: null };
    expect(toDomainTransaction(row).providerTransactionId).toBeNull();
  });

  it('throws on a corrupt row', () => {
    const row = { ...toPersistenceTransaction(build()), cardLast4: 'xx' };
    expect(() => toDomainTransaction(row)).toThrow('Corrupt transaction row');
  });
});
