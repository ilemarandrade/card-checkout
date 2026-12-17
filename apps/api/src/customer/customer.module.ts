import { Module } from '@nestjs/common';

import { CUSTOMER_REPOSITORY } from './domain/customer-repository';
import { PrismaCustomerRepository } from './infrastructure/prisma-customer.repository';
import { PersistenceModule } from '../shared/infrastructure/persistence/persistence.module';
import { PrismaService } from '../shared/infrastructure/persistence/prisma.service';

@Module({
  imports: [PersistenceModule],
  providers: [
    {
      provide: CUSTOMER_REPOSITORY,
      useFactory: (prisma: PrismaService) => new PrismaCustomerRepository(prisma),
      inject: [PrismaService],
    },
  ],
  exports: [CUSTOMER_REPOSITORY],
})
export class CustomerModule {}
