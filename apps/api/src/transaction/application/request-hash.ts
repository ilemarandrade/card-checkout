import { createHash } from 'node:crypto';

import type { CreateTransactionInput } from './create-transaction.input';

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value);
}

/** sha256 of the canonical JSON of the input without `idempotencyKey` and `cardToken`. */
export function requestHash(input: CreateTransactionInput): string {
  const { productId, quantity, customer, delivery, payment } = input;
  const { cardBrand, cardLast4, installments, acceptanceToken, personalDataAuthToken } = payment;
  const hashed = {
    productId,
    quantity,
    customer,
    delivery,
    payment: { cardBrand, cardLast4, installments, acceptanceToken, personalDataAuthToken },
  };
  return createHash('sha256').update(canonical(hashed)).digest('hex');
}
