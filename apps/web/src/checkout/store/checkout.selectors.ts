import type { RootState } from '@/app/store';
import { selectProductById } from '@/catalog';

export interface Summary {
  productInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalInCents: number;
}

/** Amounts in COP cents; `null` until the product and the config are known. */
export function selectSummary(state: RootState): Summary | null {
  const { productId, quantity, config } = state.checkout;
  const product = productId === null ? undefined : selectProductById(state, productId);
  if (!product || !config) return null;
  const productInCents = product.priceInCents * quantity;
  return {
    productInCents,
    baseFeeInCents: config.baseFeeInCents,
    deliveryFeeInCents: config.deliveryFeeInCents,
    totalInCents: productInCents + config.baseFeeInCents + config.deliveryFeeInCents,
  };
}
