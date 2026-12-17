import type { Customer } from './customer';
import type { RepositoryFactory } from '../../shared/domain/repository-factory';

export interface CustomerRepository {
  findById(id: string): Promise<Customer | null>;
  /** If the email already exists, updates fullName and phone and keeps the id. */
  upsertByEmail(customer: Omit<Customer, 'id'>): Promise<Customer>;
}

export const CUSTOMER_REPOSITORY = Symbol('CustomerRepository');

export type CustomerRepositoryFactory = RepositoryFactory<CustomerRepository>;
export const CUSTOMER_REPOSITORY_FACTORY = Symbol('CustomerRepositoryFactory');
