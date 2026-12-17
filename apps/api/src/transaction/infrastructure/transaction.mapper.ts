import type { Transaction as TransactionRow } from '@prisma/client';

import { Transaction } from '../domain/transaction';

export function toDomainTransaction(row: TransactionRow): Transaction {
  const result = Transaction.create({
    id: row.id,
    reference: row.reference,
    productId: row.productId,
    customerId: row.customerId,
    quantity: row.quantity,
    amounts: {
      productInCents: row.productAmountInCents,
      baseFeeInCents: row.baseFeeInCents,
      deliveryFeeInCents: row.deliveryFeeInCents,
      totalInCents: row.totalInCents,
    },
    installments: row.installments,
    status: row.status,
    providerTransactionId: row.providerTransactionId,
    cardBrand: row.cardBrand,
    cardLast4: row.cardLast4,
    idempotencyKey: row.idempotencyKey,
    requestHash: row.requestHash,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
  if (!result.ok) throw new Error(`Corrupt transaction row ${row.id}`);
  return result.value;
}

export function toPersistenceTransaction(t: Transaction): TransactionRow {
  return {
    id: t.id,
    reference: t.reference,
    productId: t.productId,
    customerId: t.customerId,
    quantity: t.quantity,
    productAmountInCents: t.amounts.productInCents,
    baseFeeInCents: t.amounts.baseFeeInCents,
    deliveryFeeInCents: t.amounts.deliveryFeeInCents,
    totalInCents: t.amounts.totalInCents,
    installments: t.installments,
    status: t.status,
    providerTransactionId: t.providerTransactionId,
    cardBrand: t.cardBrand,
    cardLast4: t.cardLast4,
    idempotencyKey: t.idempotencyKey,
    requestHash: t.requestHash,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}
