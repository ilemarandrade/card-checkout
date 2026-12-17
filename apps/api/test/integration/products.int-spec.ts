import { PrismaClient } from '@prisma/client';

import { PrismaProductRepository } from '../../src/infrastructure/persistence/prisma/prisma-product.repository';
import type { PrismaService } from '../../src/infrastructure/persistence/prisma/prisma.service';
import { seedProducts } from '../../src/infrastructure/persistence/prisma/seed';
import { SEED_PRODUCTS } from '../../src/infrastructure/persistence/prisma/seed-products';

describe('products persistence (real database)', () => {
  const prisma = new PrismaClient();
  const repo = new PrismaProductRepository(prisma as unknown as PrismaService);

  beforeAll(async () => {
    await prisma.$connect();
  });

  beforeEach(async () => {
    await prisma.product.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('seeding twice leaves 20 products', async () => {
    await seedProducts(prisma);
    await seedProducts(prisma);
    expect(await prisma.product.count()).toBe(20);
  });

  it('seeding again does not overwrite changed stock', async () => {
    await seedProducts(prisma);
    const id = SEED_PRODUCTS[0]?.id as string;
    await prisma.product.update({ where: { id }, data: { stock: 7 } });
    await seedProducts(prisma);
    expect((await prisma.product.findUnique({ where: { id } }))?.stock).toBe(7);
  });

  it('rejects negative stock through the CHECK constraint', async () => {
    await seedProducts(prisma);
    await expect(prisma.$executeRawUnsafe('UPDATE "Product" SET stock = -1')).rejects.toThrow();
  });

  it('paginates in a stable order without repeats', async () => {
    await seedProducts(prisma);
    const first = await repo.findPage({ page: 1, limit: 10 });
    const second = await repo.findPage({ page: 2, limit: 10 });
    const third = await repo.findPage({ page: 3, limit: 10 });
    expect(first.items).toHaveLength(10);
    expect(second.items).toHaveLength(10);
    expect(first.total).toBe(20);
    expect(second.total).toBe(20);
    const ids = [...first.items, ...second.items].map((p) => p.id);
    expect(new Set(ids).size).toBe(20);
    const ordered = await prisma.product.findMany({ orderBy: [{ name: 'asc' }, { id: 'asc' }] });
    expect(ids).toEqual(ordered.map((p) => p.id));
    expect(third).toEqual({ items: [], total: 20 });
  });
});
