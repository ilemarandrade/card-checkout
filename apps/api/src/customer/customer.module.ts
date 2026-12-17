import { Module } from '@nestjs/common';

import { CUSTOMER_REPOSITORY, CUSTOMER_REPOSITORY_FACTORY } from './domain/customer-repository';
import {
  PrismaCustomerRepository,
  createPrismaCustomerRepository,
} from './infrastructure/prisma-customer.repository';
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
    { provide: CUSTOMER_REPOSITORY_FACTORY, useValue: createPrismaCustomerRepository },
  ],
  exports: [CUSTOMER_REPOSITORY, CUSTOMER_REPOSITORY_FACTORY],
})
export class CustomerModule {}
