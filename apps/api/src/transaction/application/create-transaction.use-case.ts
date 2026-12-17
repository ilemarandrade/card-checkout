import { applyFinalStatus } from './apply-final-status';
import type { CreateTransactionInput } from './create-transaction.input';
import { requestHash } from './request-hash';
import { type TransactionView, toView } from './transaction.view';
import { Delivery } from '../../delivery/domain/delivery';
import type { DeliveryRepository } from '../../delivery/domain/delivery-repository';
import type { PaymentGateway, ProviderPayment } from '../../payment/domain/payment-gateway';
import type { Product } from '../../product/domain/product';
import type { ProductRepository } from '../../product/domain/product-repository';
import type { Clock } from '../../shared/domain/clock';
import {
  type DomainError,
  idempotencyConflict,
  outOfStock,
  productNotFound,
  validationError,
} from '../../shared/domain/domain-error';
import type { IdGenerator } from '../../shared/domain/id-generator';
import { type Result, andThenAsync, err, ok } from '../../shared/domain/result';
import { Transaction, calculateAmounts } from '../domain/transaction';
import type { TransactionRepository } from '../domain/transaction-repository';
import type { FinalStatus } from '../domain/transaction-status';
import type { UnitOfWork } from '../domain/unit-of-work';

/** Smallest total (in cents) the payment provider sandbox accepts. */
export const MIN_TOTAL_IN_CENTS = 150000;

export interface CreateTransactionDeps {
  uow: UnitOfWork;
  products: ProductRepository;
  transactions: TransactionRepository;
  deliveries: DeliveryRepository;
  gateway: PaymentGateway;
  clock: Clock;
  ids: IdGenerator;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
}

export interface CreateTransactionOutput {
  transaction: TransactionView;
  replayed: boolean;
}

interface Pending {
  transaction: Transaction;
  delivery: Delivery;
}

export class CreateTransaction {
  constructor(private readonly deps: CreateTransactionDeps) {}

  async execute(
    input: CreateTransactionInput,
  ): Promise<Result<CreateTransactionOutput, DomainError>> {
    const hash = requestHash(input);
    const replay = await this.findReplay(input.idempotencyKey, hash);
    if (!replay.ok) return replay;
    if (replay.value) return ok({ transaction: replay.value, replayed: true });

    const product = await andThenAsync(this.loadProduct(input.productId), (p) =>
      this.checkMinimum(p, input.quantity),
    );
    const reserved = await andThenAsync(product, (p) => this.reserve(input, hash, p));
    if (!reserved.ok && reserved.error.code === 'IDEMPOTENCY_KEY_TAKEN') {
      return this.replayAfterRace(input.idempotencyKey, hash, reserved.error);
    }
    const pending = reserved;
    const charged = await andThenAsync(pending, (created) => this.charge(input, created));
    return andThenAsync(charged, (transaction) => ok({ transaction, replayed: false }));
  }

  /** A concurrent request won the key: its transaction is committed, so replay it (one retry only). */
  private async replayAfterRace(
    key: string,
    hash: string,
    taken: DomainError,
  ): Promise<Result<CreateTransactionOutput, DomainError>> {
    const replay = await this.findReplay(key, hash);
    if (!replay.ok) return replay;
    return replay.value ? ok({ transaction: replay.value, replayed: true }) : err(taken);
  }

  private async findReplay(
    key: string,
    hash: string,
  ): Promise<Result<TransactionView | null, DomainError>> {
    const existing = await this.deps.transactions.findByIdempotencyKey(key);
    if (!existing) return ok(null);
    if (existing.requestHash !== hash) return err(idempotencyConflict(key));
    const delivery = await this.deps.deliveries.findByTransactionId(existing.id);
    return ok(toView(existing, delivery));
  }

  private async loadProduct(productId: string): Promise<Result<Product, DomainError>> {
    const product = await this.deps.products.findById(productId);
    return product ? ok(product) : err(productNotFound(productId));
  }

  private checkMinimum(product: Product, quantity: number): Result<Product, DomainError> {
    const { totalInCents } = this.amountsFor(product, quantity);
    return totalInCents < MIN_TOTAL_IN_CENTS
      ? err(
          validationError(`total must be at least ${MIN_TOTAL_IN_CENTS} cents`, {
            field: 'quantity',
            minimumInCents: MIN_TOTAL_IN_CENTS,
          }),
        )
      : ok(product);
  }

  private amountsFor(product: Product, quantity: number) {
    return calculateAmounts(
      product.priceInCents,
      quantity,
      this.deps.baseFeeInCents,
      this.deps.deliveryFeeInCents,
    );
  }

  /** One DB transaction: stock reservation, customer, PENDING transaction and PENDING delivery. */
  private reserve(
    input: CreateTransactionInput,
    hash: string,
    product: Product,
  ): Promise<Result<Pending, DomainError>> {
    const { ids, clock } = this.deps;
    return this.deps.uow.run(async ({ products, stock, customers, transactions, deliveries }) => {
      const reserved = await stock.reserve(product.id, input.quantity);
      if (!reserved) {
        const current = await products.findById(product.id);
        return err(outOfStock(product.id, input.quantity, current?.stock ?? 0));
      }
      const customer = await customers.upsertByEmail(input.customer);
      const now = clock.now();
      const tx = Transaction.create({
        id: ids.uuid(),
        reference: `CC-${ids.uuid()}`,
        productId: product.id,
        customerId: customer.id,
        quantity: input.quantity,
        amounts: this.amountsFor(product, input.quantity),
        installments: input.payment.installments,
        status: 'PENDING',
        providerTransactionId: null,
        cardBrand: input.payment.cardBrand,
        cardLast4: input.payment.cardLast4,
        idempotencyKey: input.idempotencyKey,
        requestHash: hash,
        createdAt: now,
        updatedAt: now,
      });
      if (!tx.ok) return tx;
      const delivery = Delivery.create({
        id: ids.uuid(),
        transactionId: tx.value.id,
        customerId: customer.id,
        ...input.delivery,
        status: 'PENDING',
      });
      if (!delivery.ok) return delivery;
      const saved = await transactions.save(tx.value);
      if (!saved.ok) return saved;
      await deliveries.save(delivery.value);
      return ok({ transaction: tx.value, delivery: delivery.value });
    });
  }

  private async charge(
    input: CreateTransactionInput,
    { transaction, delivery }: Pending,
  ): Promise<Result<TransactionView, DomainError>> {
    const result = await this.deps.gateway.createCardPayment({
      reference: transaction.reference,
      amountInCents: transaction.amounts.totalInCents,
      currency: 'COP',
      customerEmail: input.customer.email,
      cardToken: input.payment.cardToken,
      installments: input.payment.installments,
      acceptanceToken: input.payment.acceptanceToken,
      personalDataAuthToken: input.payment.personalDataAuthToken,
    });
    if (result.ok) return this.recordPayment(transaction, delivery, result.value);
    return this.failCharge(transaction.id, result.error);
  }

  private async recordPayment(
    transaction: Transaction,
    delivery: Delivery,
    payment: ProviderPayment,
  ): Promise<Result<TransactionView, DomainError>> {
    const attached = transaction.attachProviderId(payment.providerTransactionId);
    const saved = await this.deps.transactions.save(attached);
    if (!saved.ok) return saved;
    if (payment.status === 'PENDING') return ok(toView(attached, delivery));
    return applyFinalStatus(this.deps.uow, attached.id, payment.status, this.deps.clock.now());
  }

  /** Definitive failures resolve to ERROR; an unknown outcome stays PENDING with its stock reserved. */
  private async failCharge(
    transactionId: string,
    error: DomainError,
  ): Promise<Result<never, DomainError>> {
    const failure: DomainError = {
      ...error,
      details: { ...error.details, transactionId },
    };
    if (!isDefinitive(error)) return err(failure);
    const resolved = await applyFinalStatus(
      this.deps.uow,
      transactionId,
      'ERROR' satisfies FinalStatus,
      this.deps.clock.now(),
    );
    return resolved.ok ? err(failure) : err(resolved.error);
  }
}

function isDefinitive(error: DomainError): boolean {
  return (
    error.code === 'PAYMENT_REJECTED' ||
    (error.code === 'PAYMENT_PROVIDER_UNAVAILABLE' && error.details?.reason === 'PROVIDER_CONFIG')
  );
}
