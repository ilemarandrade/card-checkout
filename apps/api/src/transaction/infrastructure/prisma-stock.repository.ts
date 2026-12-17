import type { Prisma } from '@prisma/client';

import type { StockRepository, StockRepositoryFactory } from '../domain/stock-repository';

export class PrismaStockRepository implements StockRepository {
  constructor(private readonly db: Prisma.TransactionClient) {}

  async reserve(productId: string, qty: number): Promise<boolean> {
    const affected = await this.db.$executeRaw`
      UPDATE "Product" SET stock = stock - ${qty}, "updatedAt" = now()
      WHERE id = ${productId}::uuid AND stock >= ${qty}`;
    return affected === 1;
  }

  async release(productId: string, qty: number): Promise<void> {
    await this.db.$executeRaw`
      UPDATE "Product" SET stock = stock + ${qty}, "updatedAt" = now()
      WHERE id = ${productId}::uuid`;
  }
}

export const createPrismaStockRepository: StockRepositoryFactory = (context) =>
  new PrismaStockRepository(context as Prisma.TransactionClient);
