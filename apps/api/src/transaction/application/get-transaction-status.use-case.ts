import { applyFinalStatus } from './apply-final-status';
import { type TransactionView, toView } from './transaction.view';
import type { DeliveryRepository } from '../../delivery/domain/delivery-repository';
import type { PaymentGateway } from '../../payment/domain/payment-gateway';
import type { Clock } from '../../shared/domain/clock';
import { type DomainError, transactionNotFound } from '../../shared/domain/domain-error';
import { type Result, err, ok } from '../../shared/domain/result';
import type { Transaction } from '../domain/transaction';
import type { TransactionRepository } from '../domain/transaction-repository';
import type { UnitOfWork } from '../domain/unit-of-work';

export interface GetTransactionStatusDeps {
  uow: UnitOfWork;
  transactions: TransactionRepository;
  deliveries: DeliveryRepository;
  gateway: PaymentGateway;
  clock: Clock;
}

export class GetTransactionStatus {
  constructor(private readonly deps: GetTransactionStatusDeps) {}

  async execute(id: string): Promise<Result<TransactionView, DomainError>> {
    const tx = await this.deps.transactions.findById(id);
    if (!tx) return err(transactionNotFound(id));
    if (tx.status === 'PENDING' && tx.providerTransactionId) return this.sync(tx);
    return this.view(tx);
  }

  /** Any gateway failure keeps the transaction PENDING: a failed query never releases stock. */
  private async sync(tx: Transaction): Promise<Result<TransactionView, DomainError>> {
    const payment = await this.deps.gateway.getPayment(tx.providerTransactionId as string);
    if (!payment.ok || payment.value.status === 'PENDING') return this.view(tx);
    return applyFinalStatus(this.deps.uow, tx.id, payment.value.status, this.deps.clock.now());
  }

  private async view(tx: Transaction): Promise<Result<TransactionView, DomainError>> {
    const delivery = await this.deps.deliveries.findByTransactionId(tx.id);
    return ok(toView(tx, delivery));
  }
}
