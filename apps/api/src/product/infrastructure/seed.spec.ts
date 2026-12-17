import type { PrismaClient } from '@prisma/client';
import { mockDeep } from 'jest-mock-extended';

import { seedProducts } from './seed';
import { SEED_PRODUCTS } from './seed-products';

describe('seedProducts', () => {
  it('upserts every product without overwriting existing rows', async () => {
    const prisma = mockDeep<PrismaClient>();
    await seedProducts(prisma);
    expect(prisma.product.upsert).toHaveBeenCalledTimes(20);
    for (const [i, call] of prisma.product.upsert.mock.calls.entries()) {
      expect(call[0].update).toEqual({});
      expect(call[0].where).toEqual({ id: SEED_PRODUCTS[i]?.id });
    }
  });
});
