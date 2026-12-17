import { Module } from '@nestjs/common';

import { DELIVERY_REPOSITORY } from './domain/delivery-repository';
import { PrismaDeliveryRepository } from './infrastructure/prisma-delivery.repository';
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
  ],
  exports: [DELIVERY_REPOSITORY],
})
export class DeliveryModule {}
