import { Module } from '@nestjs/common';

import { GetDelivery } from './application/get-delivery.use-case';
import {
  DELIVERY_REPOSITORY,
  DELIVERY_REPOSITORY_FACTORY,
  type DeliveryRepository,
} from './domain/delivery-repository';
import {
  PrismaDeliveryRepository,
  createPrismaDeliveryRepository,
} from './infrastructure/prisma-delivery.repository';
import { DeliveriesController } from './interfaces/deliveries.controller';
import { PersistenceModule } from '../shared/infrastructure/persistence/persistence.module';
import { PrismaService } from '../shared/infrastructure/persistence/prisma.service';

@Module({
  imports: [PersistenceModule],
  controllers: [DeliveriesController],
  providers: [
    {
      provide: DELIVERY_REPOSITORY,
      useFactory: (prisma: PrismaService) => new PrismaDeliveryRepository(prisma),
      inject: [PrismaService],
    },
    { provide: DELIVERY_REPOSITORY_FACTORY, useValue: createPrismaDeliveryRepository },
    {
      provide: GetDelivery,
      useFactory: (deliveries: DeliveryRepository) => new GetDelivery(deliveries),
      inject: [DELIVERY_REPOSITORY],
    },
  ],
  exports: [DELIVERY_REPOSITORY, DELIVERY_REPOSITORY_FACTORY],
})
export class DeliveryModule {}
