import type { Prisma } from '@prisma/client';

import { toDomainTransaction, toPersistenceTransaction } from './transaction.mapper';
import type { Transaction } from '../domain/transaction';
import type {
  TransactionRepository,
  TransactionRepositoryFactory,
} from '../domain/transaction-repository';
import type { FinalStatus } from '../domain/transaction-status';

export class PrismaTransactionRepository implements TransactionRepository {
  constructor(private readonly db: Prisma.TransactionClient) {}

  async findById(id: string): Promise<Transaction | null> {
    const row = await this.db.transaction.findUnique({ where: { id } });
    return row ? toDomainTransaction(row) : null;
  }

  async findByIdempotencyKey(key: string): Promise<Transaction | null> {
    const row = await this.db.transaction.findUnique({ where: { idempotencyKey: key } });
    return row ? toDomainTransaction(row) : null;
  }

  async findPendingOlderThan(date: Date): Promise<Transaction[]> {
    const rows = await this.db.transaction.findMany({
      where: { status: 'PENDING', createdAt: { lt: date } },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(toDomainTransaction);
  }

  /** Creates the row; on an existing one only the provider id changes (status goes through resolveIfPending). */
  async save(transaction: Transaction): Promise<void> {
    await this.db.transaction.upsert({
      where: { id: transaction.id },
      create: toPersistenceTransaction(transaction),
      update: { providerTransactionId: transaction.providerTransactionId },
    });
  }

  async resolveIfPending(id: string, status: FinalStatus, now: Date): Promise<boolean> {
    const { count } = await this.db.transaction.updateMany({
      where: { id, status: 'PENDING' },
      data: { status, updatedAt: now },
    });
    return count === 1;
  }
}

export const createPrismaTransactionRepository: TransactionRepositoryFactory = (context) =>
  new PrismaTransactionRepository(context as Prisma.TransactionClient);
