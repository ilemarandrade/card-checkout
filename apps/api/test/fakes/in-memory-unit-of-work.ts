import type { InMemoryCustomerRepository } from './in-memory-customer.repository';
import type { InMemoryDeliveryRepository } from './in-memory-delivery.repository';
import type { InMemoryProductRepository } from './in-memory-product.repository';
import type { InMemoryStockRepository } from './in-memory-stock.repository';
import type { InMemoryTransactionRepository } from './in-memory-transaction.repository';
import type { DomainError } from '../../src/shared/domain/domain-error';
import type { Result } from '../../src/shared/domain/result';
import type { UnitOfWork, UnitOfWorkRepositories } from '../../src/transaction/domain/unit-of-work';

export interface InMemoryRepositories extends UnitOfWorkRepositories {
  products: InMemoryProductRepository;
  stock: InMemoryStockRepository;
  customers: InMemoryCustomerRepository;
  transactions: InMemoryTransactionRepository;
  deliveries: InMemoryDeliveryRepository;
}

/** Snapshots every fake before `work` and restores them if it returns `err` or throws. */
export class InMemoryUnitOfWork implements UnitOfWork {
  constructor(private readonly repos: InMemoryRepositories) {}

  async run<T>(
    work: (repos: UnitOfWorkRepositories) => Promise<Result<T, DomainError>>,
  ): Promise<Result<T, DomainError>> {
    const restores = [
      this.repos.products.snapshot(),
      this.repos.customers.snapshot(),
      this.repos.transactions.snapshot(),
      this.repos.deliveries.snapshot(),
    ];
    const rollback = (): void => restores.forEach((restore) => restore());
    try {
      const result = await work(this.repos);
      if (!result.ok) rollback();
      return result;
    } catch (error) {
      rollback();
      throw error;
    }
  }
}
