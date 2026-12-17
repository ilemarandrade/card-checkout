import type { PrismaClient } from '@prisma/client';

import { SEED_PRODUCTS } from './seed-products';

/** Creates the catalog. Existing rows are never overwritten, so stock changes survive restarts. */
export async function seedProducts(prisma: PrismaClient): Promise<void> {
  for (const product of SEED_PRODUCTS) {
    await prisma.product.upsert({
      where: { id: product.id },
      create: { ...product },
      update: {},
    });
  }
}
