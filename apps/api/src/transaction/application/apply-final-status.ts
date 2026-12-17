import { type TransactionView, toView } from './transaction.view';
import { type DomainError, transactionNotFound } from '../../shared/domain/domain-error';
import { type Result, err, ok } from '../../shared/domain/result';
import type { FinalStatus } from '../domain/transaction-status';
import type { UnitOfWork } from '../domain/unit-of-work';

/**
 * Applies a final status once. `resolveIfPending` is the atomic gate: only the caller that wins
 * it touches the delivery and the stock, so concurrent or repeated calls never release stock twice.
 */
export function applyFinalStatus(
  uow: UnitOfWork,
  transactionId: string,
  status: FinalStatus,
  now: Date,
): Promise<Result<TransactionView, DomainError>> {
  return uow.run(async ({ transactions, deliveries, stock }) => {
    const won = await transactions.resolveIfPending(transactionId, status, now);
    const tx = await transactions.findById(transactionId);
    if (!tx) return err(transactionNotFound(transactionId));
    let delivery = await deliveries.findByTransactionId(transactionId);

    if (won && delivery) {
      const moved = status === 'APPROVED' ? delivery.assign() : delivery.cancel();
      if (!moved.ok) return err(moved.error);
      delivery = moved.value;
      await deliveries.save(delivery);
    }
    if (won && status !== 'APPROVED') await stock.release(tx.productId, tx.quantity);

    return ok(toView(tx, delivery));
  });
}
