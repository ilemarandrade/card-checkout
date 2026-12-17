import type { CheckoutConfigDto } from '@/checkout/api/checkout-api';

export const checkoutConfig: CheckoutConfigDto = {
  baseFeeInCents: 300000,
  deliveryFeeInCents: 1000000,
  currency: 'COP',
  acceptance: {
    acceptanceToken: 'acc',
    acceptancePermalink: 'https://example.com/terminos.pdf',
    personalDataAuthToken: 'pda',
    personalDataPermalink: 'https://example.com/datos.pdf',
  },
};
