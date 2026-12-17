import type { Transaction } from '../../src/transaction/domain/transaction';
import type { TransactionRepository } from '../../src/transaction/domain/transaction-repository';
import type { FinalStatus } from '../../src/transaction/domain/transaction-status';

export class InMemoryTransactionRepository implements TransactionRepository {
  private items = new Map<string, Transaction>();

  async findById(id: string): Promise<Transaction | null> {
    return this.items.get(id) ?? null;
  }

  async findByIdempotencyKey(key: string): Promise<Transaction | null> {
    return [...this.items.values()].find((t) => t.idempotencyKey === key) ?? null;
  }

  async findPendingOlderThan(date: Date): Promise<Transaction[]> {
    return [...this.items.values()].filter(
      (t) => t.status === 'PENDING' && t.createdAt.getTime() < date.getTime(),
    );
  }

  async save(transaction: Transaction): Promise<void> {
    this.items.set(transaction.id, transaction);
  }

  /** Check and change happen in the same tick (no await in between), so it is atomic. */
  async resolveIfPending(id: string, status: FinalStatus, now: Date): Promise<boolean> {
    const current = this.items.get(id);
    if (!current || current.status !== 'PENDING') return false;
    const resolved = current.resolve(status, now);
    if (!resolved.ok) return false;
    this.items.set(id, resolved.value);
    return true;
  }

  snapshot(): () => void {
    const saved = new Map(this.items);
    return () => {
      this.items = saved;
    };
  }
}
