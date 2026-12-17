import { Module } from '@nestjs/common';

import { CustomerModule } from '../customer/customer.module';
import {
  STOCK_REPOSITORY,
  STOCK_REPOSITORY_FACTORY,
  type StockRepositoryFactory,
} from './domain/stock-repository';
import {
  TRANSACTION_REPOSITORY,
  TRANSACTION_REPOSITORY_FACTORY,
  type TransactionRepositoryFactory,
} from './domain/transaction-repository';
import { UNIT_OF_WORK } from './domain/unit-of-work';
import {
  PrismaStockRepository,
  createPrismaStockRepository,
} from './infrastructure/prisma-stock.repository';
import {
  PrismaTransactionRepository,
  createPrismaTransactionRepository,
} from './infrastructure/prisma-transaction.repository';
import { PrismaUnitOfWork } from './infrastructure/prisma-unit-of-work';
import {
  CUSTOMER_REPOSITORY_FACTORY,
  type CustomerRepositoryFactory,
} from '../customer/domain/customer-repository';
import { DeliveryModule } from '../delivery/delivery.module';
import {
  DELIVERY_REPOSITORY_FACTORY,
  type DeliveryRepositoryFactory,
} from '../delivery/domain/delivery-repository';
import {
  PRODUCT_REPOSITORY_FACTORY,
  type ProductRepositoryFactory,
} from '../product/domain/product-repository';
import { ProductModule } from '../product/product.module';
import { PersistenceModule } from '../shared/infrastructure/persistence/persistence.module';
import { PrismaService } from '../shared/infrastructure/persistence/prisma.service';

/** Provisional: the use cases and controllers are added in #133. */
@Module({
  imports: [PersistenceModule, ProductModule, CustomerModule, DeliveryModule],
  providers: [
    {
      provide: TRANSACTION_REPOSITORY,
      useFactory: (prisma: PrismaService) => new PrismaTransactionRepository(prisma),
      inject: [PrismaService],
    },
    {
      provide: STOCK_REPOSITORY,
      useFactory: (prisma: PrismaService) => new PrismaStockRepository(prisma),
      inject: [PrismaService],
    },
    { provide: TRANSACTION_REPOSITORY_FACTORY, useValue: createPrismaTransactionRepository },
    { provide: STOCK_REPOSITORY_FACTORY, useValue: createPrismaStockRepository },
    {
      provide: UNIT_OF_WORK,
      useFactory: (
        prisma: PrismaService,
        products: ProductRepositoryFactory,
        stock: StockRepositoryFactory,
        customers: CustomerRepositoryFactory,
        transactions: TransactionRepositoryFactory,
        deliveries: DeliveryRepositoryFactory,
      ) => new PrismaUnitOfWork(prisma, { products, stock, customers, transactions, deliveries }),
      inject: [
        PrismaService,
        PRODUCT_REPOSITORY_FACTORY,
        STOCK_REPOSITORY_FACTORY,
        CUSTOMER_REPOSITORY_FACTORY,
        TRANSACTION_REPOSITORY_FACTORY,
        DELIVERY_REPOSITORY_FACTORY,
      ],
    },
  ],
  exports: [TRANSACTION_REPOSITORY, STOCK_REPOSITORY, UNIT_OF_WORK],
})
export class TransactionModule {}
