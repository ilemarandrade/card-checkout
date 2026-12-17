import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

import { CheckoutModule } from './checkout/checkout.module';
import { CustomerModule } from './customer/customer.module';
import { DeliveryModule } from './delivery/delivery.module';
import { ProductModule } from './product/product.module';
import { ConfigModule } from './shared/infrastructure/config/config.module';
import { PersistenceModule } from './shared/infrastructure/persistence/persistence.module';
import { HealthController } from './shared/interfaces/http/health.controller';
import { TransactionModule } from './transaction/transaction.module';

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }]),
    ScheduleModule.forRoot(),
    ConfigModule,
    PersistenceModule,
    ProductModule,
    CheckoutModule,
    TransactionModule,
    CustomerModule,
    DeliveryModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
