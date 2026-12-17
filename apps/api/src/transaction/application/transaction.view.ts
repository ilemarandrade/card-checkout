import type { Delivery } from '../../delivery/domain/delivery';
import type { Transaction, TransactionAmounts } from '../domain/transaction';
import type { CardBrand, TransactionStatus } from '../domain/transaction-status';

export interface TransactionView {
  id: string;
  reference: string;
  status: TransactionStatus;
  productId: string;
  quantity: number;
  installments: number;
  amounts: TransactionAmounts;
  cardBrand: CardBrand;
  cardLast4: string;
  customerId: string;
  deliveryId: string | null;
  createdAt: string;
}

export function toView(tx: Transaction, delivery: Delivery | null): TransactionView {
  return {
    id: tx.id,
    reference: tx.reference,
    status: tx.status,
    productId: tx.productId,
    quantity: tx.quantity,
    installments: tx.installments,
    amounts: tx.amounts,
    cardBrand: tx.cardBrand,
    cardLast4: tx.cardLast4,
    customerId: tx.customerId,
    deliveryId: delivery?.id ?? null,
    createdAt: tx.createdAt.toISOString(),
  };
}
