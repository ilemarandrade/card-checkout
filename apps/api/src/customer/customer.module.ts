import { Module } from '@nestjs/common';

import { GetCustomer } from './application/get-customer.use-case';
import {
  CUSTOMER_REPOSITORY,
  CUSTOMER_REPOSITORY_FACTORY,
  type CustomerRepository,
} from './domain/customer-repository';
import {
  PrismaCustomerRepository,
  createPrismaCustomerRepository,
} from './infrastructure/prisma-customer.repository';
import { CustomersController } from './interfaces/customers.controller';
import { PersistenceModule } from '../shared/infrastructure/persistence/persistence.module';
import { PrismaService } from '../shared/infrastructure/persistence/prisma.service';

@Module({
  imports: [PersistenceModule],
  controllers: [CustomersController],
  providers: [
    {
      provide: CUSTOMER_REPOSITORY,
      useFactory: (prisma: PrismaService) => new PrismaCustomerRepository(prisma),
      inject: [PrismaService],
    },
    { provide: CUSTOMER_REPOSITORY_FACTORY, useValue: createPrismaCustomerRepository },
    {
      provide: GetCustomer,
      useFactory: (customers: CustomerRepository) => new GetCustomer(customers),
      inject: [CUSTOMER_REPOSITORY],
    },
  ],
  exports: [CUSTOMER_REPOSITORY, CUSTOMER_REPOSITORY_FACTORY],
})
export class CustomerModule {}
