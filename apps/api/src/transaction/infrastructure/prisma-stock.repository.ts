import type { Prisma } from '@prisma/client';

import type { StockRepository } from '../domain/stock-repository';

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
