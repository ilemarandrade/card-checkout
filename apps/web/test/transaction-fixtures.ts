import type { RootState } from '@/app/store';
import type { ProductDto } from '@/catalog';
import type { TransactionDto } from '@/transaction';

import { checkoutConfig } from './checkout-fixtures';

export const product: ProductDto = {
  id: 'p1',
  name: 'Producto',
  description: 'Descripción',
  priceInCents: 5000000,
  currency: 'COP',
  stock: 5,
  imageUrl: '/images/p1.webp',
};

/** A state ready to pay: product 5000000 x 2, config, tokenized card, no key yet. */
export function readyState(): Pick<RootState, 'catalog' | 'checkout'> {
  return {
    catalog: {
      items: [product],
      pagination: null,
      status: 'succeeded',
      error: null,
      purchaseToast: false,
    },
    checkout: {
      step: 'SUMMARY',
      productId: 'p1',
      quantity: 2,
      customer: { fullName: 'Ana Pérez', email: 'ana@example.com', phone: '3001234567' },
      delivery: { addressLine: 'Calle 1 # 2-3', city: 'Bogotá', region: 'Cundinamarca' },
      cardMeta: {
        token: 'tok_1',
        brand: 'VISA',
        last4: '4242',
        holder: 'Ana Pérez',
        installments: 3,
      },
      acceptance: { acceptanceToken: 'acc', personalDataAuthToken: 'pda' },
      idempotencyKey: null,
      config: checkoutConfig,
      configStatus: 'succeeded',
      configError: null,
      tokenizeStatus: 'idle',
      tokenizeError: null,
    },
  };
}

export const transactionDto: TransactionDto = {
  id: 'tx-1',
  reference: 'REF-1',
  status: 'PENDING',
  productId: 'p1',
  quantity: 2,
  installments: 3,
  amounts: {
    productInCents: 10000000,
    baseFeeInCents: 300000,
    deliveryFeeInCents: 1000000,
    totalInCents: 11300000,
  },
  cardBrand: 'VISA',
  cardLast4: '4242',
  customerId: 'c1',
  deliveryId: 'd1',
  createdAt: '2026-12-17T10:00:00.000Z',
};
