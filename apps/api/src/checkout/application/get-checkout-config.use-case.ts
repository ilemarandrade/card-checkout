import type { Acceptance, PaymentGateway } from '../../payment/domain/payment-gateway';
import type { DomainError } from '../../shared/domain/domain-error';
import { type Result, ok } from '../../shared/domain/result';

export interface CheckoutConfig {
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  currency: 'COP';
  acceptance: Acceptance;
}

export interface CheckoutFees {
  baseFeeInCents: number;
  deliveryFeeInCents: number;
}

export class GetCheckoutConfig {
  constructor(
    private readonly gateway: PaymentGateway,
    private readonly fees: CheckoutFees,
  ) {}

  async execute(): Promise<Result<CheckoutConfig, DomainError>> {
    const acceptance = await this.gateway.getAcceptance();
    if (!acceptance.ok) return acceptance;
    return ok({
      baseFeeInCents: this.fees.baseFeeInCents,
      deliveryFeeInCents: this.fees.deliveryFeeInCents,
      currency: 'COP',
      acceptance: acceptance.value,
    });
  }
}
