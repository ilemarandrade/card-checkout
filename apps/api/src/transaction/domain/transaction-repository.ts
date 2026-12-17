import type { Transaction } from './transaction';
import type { FinalStatus } from './transaction-status';
import type { DomainError } from '../../shared/domain/domain-error';
import type { RepositoryFactory } from '../../shared/domain/repository-factory';
import type { Result } from '../../shared/domain/result';

export interface TransactionRepository {
  findById(id: string): Promise<Transaction | null>;
  findByIdempotencyKey(key: string): Promise<Transaction | null>;
  findPendingOlderThan(date: Date): Promise<Transaction[]>;
  /** `err(IDEMPOTENCY_KEY_TAKEN)` when another transaction already holds the idempotency key. */
  save(transaction: Transaction): Promise<Result<void, DomainError>>;
  /** Atomic: UPDATE ... WHERE status = 'PENDING'. True only if it changed one row. */
  resolveIfPending(id: string, status: FinalStatus, now: Date): Promise<boolean>;
}

export const TRANSACTION_REPOSITORY = Symbol('TransactionRepository');

export type TransactionRepositoryFactory = RepositoryFactory<TransactionRepository>;
export const TRANSACTION_REPOSITORY_FACTORY = Symbol('TransactionRepositoryFactory');
