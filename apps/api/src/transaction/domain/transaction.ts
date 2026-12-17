import type { CardBrand, FinalStatus, TransactionStatus } from './transaction-status';
import {
  type DomainError,
  invalidTransition,
  validationError,
} from '../../shared/domain/domain-error';
import { type Result, err, ok } from '../../shared/domain/result';

export interface TransactionAmounts {
  productInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalInCents: number;
}

export interface TransactionProps {
  id: string;
  reference: string;
  productId: string;
  customerId: string;
  quantity: number;
  amounts: TransactionAmounts;
  installments: number;
  status: TransactionStatus;
  providerTransactionId: string | null;
  cardBrand: CardBrand;
  cardLast4: string;
  idempotencyKey: string;
  requestHash: string;
  createdAt: Date;
  updatedAt: Date;
}

const INSTALLMENTS_MAX = 36;

export function calculateAmounts(
  priceInCents: number,
  quantity: number,
  baseFeeInCents: number,
  deliveryFeeInCents: number,
): TransactionAmounts {
  const productInCents = priceInCents * quantity;
  return {
    productInCents,
    baseFeeInCents,
    deliveryFeeInCents,
    totalInCents: productInCents + baseFeeInCents + deliveryFeeInCents,
  };
}

export class Transaction {
  readonly id: string;
  readonly reference: string;
  readonly productId: string;
  readonly customerId: string;
  readonly quantity: number;
  readonly amounts: TransactionAmounts;
  readonly installments: number;
  readonly status: TransactionStatus;
  readonly providerTransactionId: string | null;
  readonly cardBrand: CardBrand;
  readonly cardLast4: string;
  readonly idempotencyKey: string;
  readonly requestHash: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  private constructor(props: TransactionProps) {
    this.id = props.id;
    this.reference = props.reference;
    this.productId = props.productId;
    this.customerId = props.customerId;
    this.quantity = props.quantity;
    this.amounts = props.amounts;
    this.installments = props.installments;
    this.status = props.status;
    this.providerTransactionId = props.providerTransactionId;
    this.cardBrand = props.cardBrand;
    this.cardLast4 = props.cardLast4;
    this.idempotencyKey = props.idempotencyKey;
    this.requestHash = props.requestHash;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  static create(props: TransactionProps): Result<Transaction, DomainError> {
    if (!Number.isInteger(props.quantity) || props.quantity < 1) {
      return err(validationError('quantity must be a positive integer', { field: 'quantity' }));
    }
    if (
      !Number.isInteger(props.installments) ||
      props.installments < 1 ||
      props.installments > INSTALLMENTS_MAX
    ) {
      return err(
        validationError(`installments must be between 1 and ${INSTALLMENTS_MAX}`, {
          field: 'installments',
        }),
      );
    }
    if (!/^\d{4}$/.test(props.cardLast4)) {
      return err(validationError('cardLast4 must have 4 digits', { field: 'cardLast4' }));
    }
    if (props.idempotencyKey.length === 0) {
      return err(validationError('idempotencyKey is required', { field: 'idempotencyKey' }));
    }
    const cents = Object.values(props.amounts);
    if (cents.some((c) => !Number.isInteger(c) || c < 0)) {
      return err(validationError('amounts must be non-negative integers', { field: 'amounts' }));
    }
    return ok(new Transaction(props));
  }

  resolve(status: FinalStatus, now: Date): Result<Transaction, DomainError> {
    if (this.status !== 'PENDING') {
      return err(invalidTransition('Transaction', this.status, status));
    }
    return ok(new Transaction({ ...this.toProps(), status, updatedAt: now }));
  }

  attachProviderId(id: string): Transaction {
    return new Transaction({ ...this.toProps(), providerTransactionId: id });
  }

  private toProps(): TransactionProps {
    return {
      id: this.id,
      reference: this.reference,
      productId: this.productId,
      customerId: this.customerId,
      quantity: this.quantity,
      amounts: this.amounts,
      installments: this.installments,
      status: this.status,
      providerTransactionId: this.providerTransactionId,
      cardBrand: this.cardBrand,
      cardLast4: this.cardLast4,
      idempotencyKey: this.idempotencyKey,
      requestHash: this.requestHash,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}
