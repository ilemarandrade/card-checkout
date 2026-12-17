import type { PrismaClient } from '@prisma/client';
import { mockDeep } from 'jest-mock-extended';

import { PrismaStockRepository } from './prisma-stock.repository';

describe('PrismaStockRepository', () => {
  const prisma = mockDeep<PrismaClient>();
  const repo = new PrismaStockRepository(prisma);

  beforeEach(() => jest.resetAllMocks());

  it('reserve returns true when one row was updated', async () => {
    prisma.$executeRaw.mockResolvedValue(1);
    expect(await repo.reserve('p1', 2)).toBe(true);
  });

  it('reserve returns false when $executeRaw affects 0 rows', async () => {
    prisma.$executeRaw.mockResolvedValue(0);
    expect(await repo.reserve('p1', 2)).toBe(false);
  });

  it('release adds the quantity back', async () => {
    prisma.$executeRaw.mockResolvedValue(1);
    await repo.release('p1', 3);
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    const [strings, ...values] = prisma.$executeRaw.mock.calls[0] as unknown as [
      TemplateStringsArray,
      ...unknown[],
    ];
    expect(strings.join('?')).toContain('stock + ');
    expect(values).toEqual([3, 'p1']);
  });
});
