import type {
  Acceptance,
  CardPaymentInput,
  PaymentGateway,
  ProviderPayment,
} from '../../src/payment/domain/payment-gateway';
import type { DomainError } from '../../src/shared/domain/domain-error';
import { err, ok, type Result } from '../../src/shared/domain/result';

export type GatewayOperation =
  'getAcceptance' | 'createCardPayment' | 'getPayment' | 'findPaymentByReference';

export interface GatewayCall {
  operation: GatewayOperation;
  args: unknown[];
}

const DEFAULT_ACCEPTANCE: Acceptance = {
  acceptanceToken: 'acceptance-token',
  acceptancePermalink: 'https://provider.test/acceptance.pdf',
  personalDataAuthToken: 'personal-data-token',
  personalDataPermalink: 'https://provider.test/personal-data.pdf',
};

/** Configurable fake: one response per operation, `failNextWith`, and recorded `calls`. */
export class InMemoryPaymentGateway implements PaymentGateway {
  readonly calls: GatewayCall[] = [];

  acceptance: Result<Acceptance, DomainError> = ok(DEFAULT_ACCEPTANCE);
  createResponse: Result<ProviderPayment, DomainError> = ok({
    providerTransactionId: 'provider-tx-1',
    status: 'PENDING',
  });
  paymentResponse: Result<ProviderPayment, DomainError> = ok({
    providerTransactionId: 'provider-tx-1',
    status: 'PENDING',
  });
  findResponse: Result<ProviderPayment | null, DomainError> = ok(null);

  private nextFailure: DomainError | null = null;

  failNextWith(error: DomainError): void {
    this.nextFailure = error;
  }

  async getAcceptance(): Promise<Result<Acceptance, DomainError>> {
    return this.respond('getAcceptance', [], this.acceptance);
  }

  async createCardPayment(input: CardPaymentInput): Promise<Result<ProviderPayment, DomainError>> {
    return this.respond('createCardPayment', [input], this.createResponse);
  }

  async getPayment(providerId: string): Promise<Result<ProviderPayment, DomainError>> {
    return this.respond('getPayment', [providerId], this.paymentResponse);
  }

  async findPaymentByReference(
    reference: string,
  ): Promise<Result<ProviderPayment | null, DomainError>> {
    return this.respond('findPaymentByReference', [reference], this.findResponse);
  }

  callsTo(operation: GatewayOperation): GatewayCall[] {
    return this.calls.filter((call) => call.operation === operation);
  }

  private respond<T>(
    operation: GatewayOperation,
    args: unknown[],
    response: Result<T, DomainError>,
  ): Result<T, DomainError> {
    this.calls.push({ operation, args });
    if (this.nextFailure) {
      const failure = this.nextFailure;
      this.nextFailure = null;
      return err(failure);
    }
    return response;
  }
}
