import type { Customer } from './customer';

export interface CustomerRepository {
  findById(id: string): Promise<Customer | null>;
  /** If the email already exists, updates fullName and phone and keeps the id. */
  upsertByEmail(customer: Omit<Customer, 'id'>): Promise<Customer>;
}

export const CUSTOMER_REPOSITORY = Symbol('CustomerRepository');
