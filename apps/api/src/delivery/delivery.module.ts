import { Module } from '@nestjs/common';

import { DELIVERY_REPOSITORY, DELIVERY_REPOSITORY_FACTORY } from './domain/delivery-repository';
import {
  PrismaDeliveryRepository,
  createPrismaDeliveryRepository,
} from './infrastructure/prisma-delivery.repository';
import { PersistenceModule } from '../shared/infrastructure/persistence/persistence.module';
import { PrismaService } from '../shared/infrastructure/persistence/prisma.service';

@Module({
  imports: [PersistenceModule],
  providers: [
    {
      provide: DELIVERY_REPOSITORY,
      useFactory: (prisma: PrismaService) => new PrismaDeliveryRepository(prisma),
      inject: [PrismaService],
    },
    { provide: DELIVERY_REPOSITORY_FACTORY, useValue: createPrismaDeliveryRepository },
  ],
  exports: [DELIVERY_REPOSITORY, DELIVERY_REPOSITORY_FACTORY],
})
export class DeliveryModule {}
