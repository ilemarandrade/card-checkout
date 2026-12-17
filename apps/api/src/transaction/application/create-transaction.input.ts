import type { CardBrand } from '../domain/transaction-status';

export interface CreateTransactionInput {
  idempotencyKey: string;
  productId: string;
  quantity: number;
  customer: { fullName: string; email: string; phone: string };
  delivery: { addressLine: string; city: string; region: string };
  payment: {
    cardToken: string;
    cardBrand: CardBrand;
    cardLast4: string;
    installments: number;
    acceptanceToken: string;
    personalDataAuthToken: string;
  };
}
