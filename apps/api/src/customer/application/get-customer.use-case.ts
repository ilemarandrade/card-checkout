import { maskEmail } from './mask-email';
import { type DomainError, customerNotFound } from '../../shared/domain/domain-error';
import { type Result, err, ok } from '../../shared/domain/result';
import type { CustomerRepository } from '../domain/customer-repository';

export interface CustomerView {
  id: string;
  fullName: string;
  /** Masked: never the full address. */
  email: string;
  /** Never the full phone number. */
  phoneLast4: string;
}

export class GetCustomer {
  constructor(private readonly customers: CustomerRepository) {}

  async execute(id: string): Promise<Result<CustomerView, DomainError>> {
    const customer = await this.customers.findById(id);
    if (!customer) return err(customerNotFound(id));
    return ok({
      id: customer.id,
      fullName: customer.fullName,
      email: maskEmail(customer.email),
      phoneLast4: customer.phone.slice(-4),
    });
  }
}
