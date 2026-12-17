import { Module } from '@nestjs/common';

import { CreateTransaction } from './application/create-transaction.use-case';
import { GetTransactionStatus } from './application/get-transaction-status.use-case';
import { ReconcilePendingTransactions } from './application/reconcile-pending-transactions.use-case';
import { CustomerModule } from '../customer/customer.module';
import {
  STOCK_REPOSITORY,
  STOCK_REPOSITORY_FACTORY,
  type StockRepositoryFactory,
} from './domain/stock-repository';
import {
  TRANSACTION_REPOSITORY,
  TRANSACTION_REPOSITORY_FACTORY,
  type TransactionRepository,
  type TransactionRepositoryFactory,
} from './domain/transaction-repository';
import { UNIT_OF_WORK, type UnitOfWork } from './domain/unit-of-work';
import {
  PrismaStockRepository,
  createPrismaStockRepository,
} from './infrastructure/prisma-stock.repository';
import {
  PrismaTransactionRepository,
  createPrismaTransactionRepository,
} from './infrastructure/prisma-transaction.repository';
import { PrismaUnitOfWork } from './infrastructure/prisma-unit-of-work';
import { ReconciliationJob } from './interfaces/reconciliation.job';
import { TransactionsController } from './interfaces/transactions.controller';
import {
  CUSTOMER_REPOSITORY_FACTORY,
  type CustomerRepositoryFactory,
} from '../customer/domain/customer-repository';
import { DeliveryModule } from '../delivery/delivery.module';
import {
  DELIVERY_REPOSITORY,
  DELIVERY_REPOSITORY_FACTORY,
  type DeliveryRepository,
  type DeliveryRepositoryFactory,
} from '../delivery/domain/delivery-repository';
import { PAYMENT_GATEWAY, type PaymentGateway } from '../payment/domain/payment-gateway';
import { PaymentModule } from '../payment/payment.module';
import {
  PRODUCT_REPOSITORY,
  PRODUCT_REPOSITORY_FACTORY,
  type ProductRepository,
  type ProductRepositoryFactory,
} from '../product/domain/product-repository';
import { ProductModule } from '../product/product.module';
import { CLOCK, type Clock } from '../shared/domain/clock';
import { ID_GENERATOR, type IdGenerator } from '../shared/domain/id-generator';
import { ConfigModule } from '../shared/infrastructure/config/config.module';
import { APP_CONFIG, type AppConfig } from '../shared/infrastructure/config/env';
import { CryptoIdGenerator } from '../shared/infrastructure/crypto-id-generator';
import { PersistenceModule } from '../shared/infrastructure/persistence/persistence.module';
import { PrismaService } from '../shared/infrastructure/persistence/prisma.service';
import { SystemClock } from '../shared/infrastructure/system-clock';

@Module({
  imports: [
    ConfigModule,
    PersistenceModule,
    ProductModule,
    CustomerModule,
    DeliveryModule,
    PaymentModule,
  ],
  controllers: [TransactionsController],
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
    { provide: CLOCK, useClass: SystemClock },
    { provide: ID_GENERATOR, useClass: CryptoIdGenerator },
    {
      provide: CreateTransaction,
      useFactory: (
        uow: UnitOfWork,
        products: ProductRepository,
        transactions: TransactionRepository,
        deliveries: DeliveryRepository,
        gateway: PaymentGateway,
        clock: Clock,
        ids: IdGenerator,
        config: AppConfig,
      ) =>
        new CreateTransaction({
          uow,
          products,
          transactions,
          deliveries,
          gateway,
          clock,
          ids,
          baseFeeInCents: config.baseFeeInCents,
          deliveryFeeInCents: config.deliveryFeeInCents,
        }),
      inject: [
        UNIT_OF_WORK,
        PRODUCT_REPOSITORY,
        TRANSACTION_REPOSITORY,
        DELIVERY_REPOSITORY,
        PAYMENT_GATEWAY,
        CLOCK,
        ID_GENERATOR,
        APP_CONFIG,
      ],
    },
    {
      provide: GetTransactionStatus,
      useFactory: (
        uow: UnitOfWork,
        transactions: TransactionRepository,
        deliveries: DeliveryRepository,
        gateway: PaymentGateway,
        clock: Clock,
      ) => new GetTransactionStatus({ uow, transactions, deliveries, gateway, clock }),
      inject: [UNIT_OF_WORK, TRANSACTION_REPOSITORY, DELIVERY_REPOSITORY, PAYMENT_GATEWAY, CLOCK],
    },
    {
      provide: ReconcilePendingTransactions,
      useFactory: (uow: UnitOfWork, transactions: TransactionRepository, gateway: PaymentGateway) =>
        new ReconcilePendingTransactions({ uow, transactions, gateway }),
      inject: [UNIT_OF_WORK, TRANSACTION_REPOSITORY, PAYMENT_GATEWAY],
    },
    {
      provide: ReconciliationJob,
      useFactory: (reconcile: ReconcilePendingTransactions, clock: Clock) =>
        new ReconciliationJob(reconcile, clock),
      inject: [ReconcilePendingTransactions, CLOCK],
    },
  ],
  exports: [
    TRANSACTION_REPOSITORY,
    STOCK_REPOSITORY,
    UNIT_OF_WORK,
    CreateTransaction,
    GetTransactionStatus,
  ],
})
export class TransactionModule {}
