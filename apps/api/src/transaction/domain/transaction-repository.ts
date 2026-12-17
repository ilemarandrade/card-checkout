import type { Transaction } from './transaction';
import type { FinalStatus } from './transaction-status';

export interface TransactionRepository {
  findById(id: string): Promise<Transaction | null>;
  findByIdempotencyKey(key: string): Promise<Transaction | null>;
  findPendingOlderThan(date: Date): Promise<Transaction[]>;
  save(transaction: Transaction): Promise<void>;
  /** Atomic: UPDATE ... WHERE status = 'PENDING'. True only if it changed one row. */
  resolveIfPending(id: string, status: FinalStatus, now: Date): Promise<boolean>;
}

export const TRANSACTION_REPOSITORY = Symbol('TransactionRepository');
