import type { Product as PrismaProduct, PrismaClient } from '@prisma/client';
import { mockDeep } from 'jest-mock-extended';

import { PrismaProductRepository } from './prisma-product.repository';
import type { PrismaService } from '../../shared/infrastructure/persistence/prisma.service';

const row = (n: number): PrismaProduct => ({
  id: `0f8b6d4e-1a2b-4c3d-8e9f-0000000000${String(n).padStart(2, '0')}`,
  name: `Producto ${n}`,
  description: 'Descripción de prueba.',
  priceInCents: 1000,
  currency: 'COP',
  stock: n,
  imageUrl: '/images/products/x.webp',
  createdAt: new Date(),
  updatedAt: new Date(),
});

describe('PrismaProductRepository', () => {
  const prisma = mockDeep<PrismaClient>();
  const repo = new PrismaProductRepository(prisma as unknown as PrismaService);

  beforeEach(() => jest.resetAllMocks());

  it('findPage paginates with a stable order', async () => {
    prisma.$transaction.mockResolvedValue([[row(1), row(2)], 20] as never);
    const result = await repo.findPage({ page: 2, limit: 10 });
    expect(prisma.product.findMany).toHaveBeenCalledWith({
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      skip: 10,
      take: 10,
    });
    expect(prisma.product.count).toHaveBeenCalled();
    expect(result.total).toBe(20);
    expect(result.items.map((p) => p.id)).toEqual([row(1).id, row(2).id]);
  });

  it('findById returns null when there is no row', async () => {
    prisma.product.findUnique.mockResolvedValue(null);
    expect(await repo.findById('x')).toBeNull();
    expect(prisma.product.findUnique).toHaveBeenCalledWith({ where: { id: 'x' } });
  });

  it('findById returns the entity when there is a row', async () => {
    prisma.product.findUnique.mockResolvedValue(row(3));
    const product = await repo.findById(row(3).id);
    expect(product?.name).toBe('Producto 3');
  });
});
