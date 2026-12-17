import type { Transaction } from './transaction';
import type { FinalStatus } from './transaction-status';
import type { RepositoryFactory } from '../../shared/domain/repository-factory';

export interface TransactionRepository {
  findById(id: string): Promise<Transaction | null>;
  findByIdempotencyKey(key: string): Promise<Transaction | null>;
  findPendingOlderThan(date: Date): Promise<Transaction[]>;
  save(transaction: Transaction): Promise<void>;
  /** Atomic: UPDATE ... WHERE status = 'PENDING'. True only if it changed one row. */
  resolveIfPending(id: string, status: FinalStatus, now: Date): Promise<boolean>;
}

export const TRANSACTION_REPOSITORY = Symbol('TransactionRepository');

export type TransactionRepositoryFactory = RepositoryFactory<TransactionRepository>;
export const TRANSACTION_REPOSITORY_FACTORY = Symbol('TransactionRepositoryFactory');
