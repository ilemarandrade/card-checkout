import { createAppStore } from '@/app/store';

import { selectSummary } from './checkout.selectors';
import { readyState } from '../../../test/transaction-fixtures';

describe('selectSummary', () => {
  it('adds the fees to price x quantity (5000000 x 2 -> 11300000)', () => {
    expect(selectSummary(createAppStore(readyState()).getState())).toEqual({
      productInCents: 10000000,
      baseFeeInCents: 300000,
      deliveryFeeInCents: 1000000,
      totalInCents: 11300000,
    });
  });

  it('is null until the product and the config are known', () => {
    const base = readyState();
    expect(selectSummary(createAppStore().getState())).toBeNull();
    expect(
      selectSummary(
        createAppStore({ ...base, checkout: { ...base.checkout, config: null } }).getState(),
      ),
    ).toBeNull();
  });
});
