import { applyFinalStatus } from './apply-final-status';
import type { PaymentGateway, ProviderPayment } from '../../payment/domain/payment-gateway';
import { type Result, ok } from '../../shared/domain/result';
import type { Transaction } from '../domain/transaction';
import type { TransactionRepository } from '../domain/transaction-repository';
import type { UnitOfWork } from '../domain/unit-of-work';

const MINUTE_MS = 60_000;
const MIN_AGE_MS = 5 * MINUTE_MS;
const REFERENCE_LOOKUP_AGE_MS = 15 * MINUTE_MS;

export interface ReconcilePendingTransactionsDeps {
  uow: UnitOfWork;
  transactions: TransactionRepository;
  gateway: PaymentGateway;
}

export interface ReconciliationSummary {
  checked: number;
  resolved: number;
}

/**
 * Resolves PENDING transactions the user abandoned. Each transition goes through `applyFinalStatus`,
 * whose conditional update makes the job safe to run concurrently. A gateway failure on one
 * transaction never aborts the rest and never releases stock.
 *
 * Known limitation: `resolved` counts every `applyFinalStatus` that returns ok, including when a
 * concurrent resolver won the transition first, so it can slightly overcount.
 */
export class ReconcilePendingTransactions {
  constructor(private readonly deps: ReconcilePendingTransactionsDeps) {}

  async execute(now: Date): Promise<Result<ReconciliationSummary, never>> {
    const pending = await this.deps.transactions.findPendingOlderThan(
      new Date(now.getTime() - MIN_AGE_MS),
    );
    let resolved = 0;
    for (const tx of pending) {
      if (await this.reconcile(tx, now)) resolved += 1;
    }
    return ok({ checked: pending.length, resolved });
  }

  private async reconcile(tx: Transaction, now: Date): Promise<boolean> {
    if (tx.providerTransactionId) return this.syncById(tx, tx.providerTransactionId, now);
    if (now.getTime() - tx.createdAt.getTime() <= REFERENCE_LOOKUP_AGE_MS) return false;
    return this.syncByReference(tx, now);
  }

  private async syncById(tx: Transaction, providerId: string, now: Date): Promise<boolean> {
    const payment = await this.deps.gateway.getPayment(providerId);
    if (!payment.ok) return false;
    return this.apply(tx.id, payment.value, now);
  }

  private async syncByReference(tx: Transaction, now: Date): Promise<boolean> {
    const found = await this.deps.gateway.findPaymentByReference(tx.reference);
    if (!found.ok) return false;
    if (found.value === null) {
      const result = await applyFinalStatus(this.deps.uow, tx.id, 'ERROR', now);
      return result.ok;
    }
    const saved = await this.deps.transactions.save(
      tx.attachProviderId(found.value.providerTransactionId),
    );
    if (!saved.ok) return false;
    return this.apply(tx.id, found.value, now);
  }

  private async apply(id: string, payment: ProviderPayment, now: Date): Promise<boolean> {
    if (payment.status === 'PENDING') return false;
    const result = await applyFinalStatus(this.deps.uow, id, payment.status, now);
    return result.ok;
  }
}
