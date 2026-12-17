import type { PrismaClient } from '@prisma/client';

import type { CustomerRepositoryFactory } from '../../customer/domain/customer-repository';
import type { DeliveryRepositoryFactory } from '../../delivery/domain/delivery-repository';
import type { ProductRepositoryFactory } from '../../product/domain/product-repository';
import type { DomainError } from '../../shared/domain/domain-error';
import { type Result, err } from '../../shared/domain/result';
import type { StockRepositoryFactory } from '../domain/stock-repository';
import type { TransactionRepositoryFactory } from '../domain/transaction-repository';
import type { UnitOfWork, UnitOfWorkRepositories } from '../domain/unit-of-work';

export interface UnitOfWorkFactories {
  products: ProductRepositoryFactory;
  stock: StockRepositoryFactory;
  customers: CustomerRepositoryFactory;
  transactions: TransactionRepositoryFactory;
  deliveries: DeliveryRepositoryFactory;
}

/** Internal: aborts the Prisma transaction when the work returns `err`. The only throw allowed. */
class RollbackSignal extends Error {
  constructor(readonly domainError: DomainError) {
    super('rollback');
  }
}

export class PrismaUnitOfWork implements UnitOfWork {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly factories: UnitOfWorkFactories,
  ) {}

  async run<T>(
    work: (repos: UnitOfWorkRepositories) => Promise<Result<T, DomainError>>,
  ): Promise<Result<T, DomainError>> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const result = await work({
          products: this.factories.products(tx),
          stock: this.factories.stock(tx),
          customers: this.factories.customers(tx),
          transactions: this.factories.transactions(tx),
          deliveries: this.factories.deliveries(tx),
        });
        if (!result.ok) throw new RollbackSignal(result.error);
        return result;
      });
    } catch (error) {
      if (error instanceof RollbackSignal) return err(error.domainError);
      throw error;
    }
  }
}
