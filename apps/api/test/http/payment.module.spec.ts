import { Test } from '@nestjs/testing';

import { PAYMENT_GATEWAY, type PaymentGateway } from '../../src/payment/domain/payment-gateway';
import { HttpPaymentGateway } from '../../src/payment/infrastructure/http-payment-gateway';
import { PaymentModule } from '../../src/payment/payment.module';

const ENV = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  CORS_ORIGIN: 'http://localhost:5173',
  PAYMENT_PROVIDER_API_URL: 'https://provider.test/v1',
  PAYMENT_PROVIDER_PUBLIC_KEY: 'pub',
  PAYMENT_PROVIDER_PRIVATE_KEY: 'prv',
  PAYMENT_PROVIDER_INTEGRITY_SECRET: 'sec',
};

describe('PaymentModule', () => {
  const original = { ...process.env };

  beforeAll(() => {
    Object.assign(process.env, ENV);
  });

  afterAll(() => {
    process.env = original;
  });

  it('provides the gateway under PAYMENT_GATEWAY and exports only that token', async () => {
    const moduleRef = await Test.createTestingModule({ imports: [PaymentModule] }).compile();
    expect(moduleRef.get<PaymentGateway>(PAYMENT_GATEWAY, { strict: false })).toBeInstanceOf(
      HttpPaymentGateway,
    );
    const exported = Reflect.getMetadata('exports', PaymentModule) as unknown[];
    expect(exported).toEqual([PAYMENT_GATEWAY]);
  });
});
