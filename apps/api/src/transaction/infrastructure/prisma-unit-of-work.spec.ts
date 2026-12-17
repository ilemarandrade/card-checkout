import type { PrismaClient } from '@prisma/client';
import { mockDeep } from 'jest-mock-extended';

import { PrismaUnitOfWork } from './prisma-unit-of-work';
import { productNotFound } from '../../shared/domain/domain-error';
import { err, ok } from '../../shared/domain/result';

describe('PrismaUnitOfWork', () => {
  const prisma = mockDeep<PrismaClient>();
  const tx = { tx: true };
  const factories = {
    products: jest.fn((context: unknown) => ({ kind: 'products', context })),
    stock: jest.fn((context: unknown) => ({ kind: 'stock', context })),
    customers: jest.fn((context: unknown) => ({ kind: 'customers', context })),
    transactions: jest.fn((context: unknown) => ({ kind: 'transactions', context })),
    deliveries: jest.fn((context: unknown) => ({ kind: 'deliveries', context })),
  };
  const uow = new PrismaUnitOfWork(prisma, factories as never);

  beforeEach(() => {
    jest.clearAllMocks();
    // Same contract as Prisma: commit if the callback resolves, reject (roll back) if it rejects.
    prisma.$transaction.mockImplementation((async (fn: (client: unknown) => Promise<unknown>) =>
      fn(tx)) as never);
  });

  it('binds every repository to the transaction client and returns the ok of the work', async () => {
    const result = await uow.run(async (repos) => {
      expect(Object.keys(repos).sort()).toEqual([
        'customers',
        'deliveries',
        'products',
        'stock',
        'transactions',
      ]);
      return ok(42);
    });
    expect(result).toEqual(ok(42));
    for (const factory of Object.values(factories)) expect(factory).toHaveBeenCalledWith(tx);
  });

  it('returns the err of the work and does not commit', async () => {
    const error = productNotFound('p1');
    let committed = false;
    prisma.$transaction.mockImplementation((async (fn: (client: unknown) => Promise<unknown>) => {
      const value = await fn(tx); // rejects with the rollback signal, so nothing commits
      committed = true;
      return value;
    }) as never);
    const result = await uow.run(async () => err(error));
    expect(result).toEqual(err(error));
    expect(committed).toBe(false);
  });

  it('propagates unexpected exceptions', async () => {
    await expect(
      uow.run(async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
  });
});
