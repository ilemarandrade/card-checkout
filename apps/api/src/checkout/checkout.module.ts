import { Module } from '@nestjs/common';

import { GetCheckoutConfig } from './application/get-checkout-config.use-case';
import { CheckoutController } from './interfaces/checkout.controller';
import { PAYMENT_GATEWAY, type PaymentGateway } from '../payment/domain/payment-gateway';
import { PaymentModule } from '../payment/payment.module';
import { ConfigModule } from '../shared/infrastructure/config/config.module';
import { APP_CONFIG, type AppConfig } from '../shared/infrastructure/config/env';

@Module({
  imports: [PaymentModule, ConfigModule],
  controllers: [CheckoutController],
  providers: [
    {
      provide: GetCheckoutConfig,
      useFactory: (gateway: PaymentGateway, config: AppConfig): GetCheckoutConfig =>
        new GetCheckoutConfig(gateway, {
          baseFeeInCents: config.baseFeeInCents,
          deliveryFeeInCents: config.deliveryFeeInCents,
        }),
      inject: [PAYMENT_GATEWAY, APP_CONFIG],
    },
  ],
})
export class CheckoutModule {}
