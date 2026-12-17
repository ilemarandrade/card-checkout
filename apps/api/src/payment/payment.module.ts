import { Module } from '@nestjs/common';

import { PAYMENT_GATEWAY } from './domain/payment-gateway';
import { HttpPaymentGateway } from './infrastructure/http-payment-gateway';
import { ConfigModule } from '../shared/infrastructure/config/config.module';
import { APP_CONFIG, type AppConfig } from '../shared/infrastructure/config/env';

@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: PAYMENT_GATEWAY,
      useFactory: (config: AppConfig): HttpPaymentGateway =>
        new HttpPaymentGateway(config.paymentProvider),
      inject: [APP_CONFIG],
    },
  ],
  exports: [PAYMENT_GATEWAY],
})
export class PaymentModule {}
