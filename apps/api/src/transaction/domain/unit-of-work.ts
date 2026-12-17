import type { StockRepository } from './stock-repository';
import type { TransactionRepository } from './transaction-repository';
import type { CustomerRepository } from '../../customer/domain/customer-repository';
import type { DeliveryRepository } from '../../delivery/domain/delivery-repository';
import type { ProductRepository } from '../../product/domain/product-repository';
import type { DomainError } from '../../shared/domain/domain-error';
import type { Result } from '../../shared/domain/result';

export interface UnitOfWorkRepositories {
  products: ProductRepository;
  stock: StockRepository;
  customers: CustomerRepository;
  transactions: TransactionRepository;
  deliveries: DeliveryRepository;
}

export interface UnitOfWork {
  /** Rolls back every change if `work` returns `err` (or throws). */
  run<T>(
    work: (repos: UnitOfWorkRepositories) => Promise<Result<T, DomainError>>,
  ): Promise<Result<T, DomainError>>;
}

export const UNIT_OF_WORK = Symbol('UnitOfWork');
