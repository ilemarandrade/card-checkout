import type { DomainError } from '../../shared/domain/domain-error';
import type { Result } from '../../shared/domain/result';

export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');

export type PaymentStatus = 'PENDING' | 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR';

export interface Acceptance {
  acceptanceToken: string;
  acceptancePermalink: string;
  personalDataAuthToken: string;
  personalDataPermalink: string;
}

export interface CardPaymentInput {
  reference: string;
  amountInCents: number;
  currency: 'COP';
  customerEmail: string;
  cardToken: string;
  installments: number;
  acceptanceToken: string;
  personalDataAuthToken: string;
}

export interface ProviderPayment {
  providerTransactionId: string;
  status: PaymentStatus;
}

export interface PaymentGateway {
  getAcceptance(): Promise<Result<Acceptance, DomainError>>;
  createCardPayment(input: CardPaymentInput): Promise<Result<ProviderPayment, DomainError>>;
  getPayment(providerId: string): Promise<Result<ProviderPayment, DomainError>>;
  findPaymentByReference(reference: string): Promise<Result<ProviderPayment | null, DomainError>>;
}
