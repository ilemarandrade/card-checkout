import { Module } from '@nestjs/common';

import { STOCK_REPOSITORY } from './domain/stock-repository';
import { TRANSACTION_REPOSITORY } from './domain/transaction-repository';
import { PrismaStockRepository } from './infrastructure/prisma-stock.repository';
import { PrismaTransactionRepository } from './infrastructure/prisma-transaction.repository';
import { PersistenceModule } from '../shared/infrastructure/persistence/persistence.module';
import { PrismaService } from '../shared/infrastructure/persistence/prisma.service';

/** Provisional: the use cases and controllers are added in #133. UNIT_OF_WORK is pending (see #131). */
@Module({
  imports: [PersistenceModule],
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
  ],
  exports: [TRANSACTION_REPOSITORY, STOCK_REPOSITORY],
})
export class TransactionModule {}
