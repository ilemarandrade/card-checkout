import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import { createTestApp, testConfig } from './create-test-app';
import { GetCheckoutConfig } from '../../src/checkout/application/get-checkout-config.use-case';
import { CheckoutController } from '../../src/checkout/interfaces/checkout.controller';
import { paymentProviderUnavailable } from '../../src/shared/domain/domain-error';
import { InMemoryPaymentGateway } from '../fakes/in-memory-payment-gateway';

const ENVELOPE_KEYS = ['status', 'meta', 'code', 'message', 'data'];

describe('CheckoutController', () => {
  let app: NestExpressApplication;
  let gateway: InMemoryPaymentGateway;

  beforeEach(async () => {
    gateway = new InMemoryPaymentGateway();
    app = await createTestApp({
      controllers: [CheckoutController],
      providers: [
        {
          provide: GetCheckoutConfig,
          useFactory: () =>
            new GetCheckoutConfig(gateway, {
              baseFeeInCents: testConfig.baseFeeInCents,
              deliveryFeeInCents: testConfig.deliveryFeeInCents,
            }),
        },
      ],
    });
  });

  afterEach(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  it('devuelve las tarifas y la aceptación', async () => {
    const res = await http().get('/api/checkout/config').expect(200);
    expect(Object.keys(res.body)).toEqual(ENVELOPE_KEYS);
    expect(res.body.code).toBe('OK');
    expect(res.body.data).toEqual({
      baseFeeInCents: 300000,
      deliveryFeeInCents: 1000000,
      currency: 'COP',
      acceptance: {
        acceptanceToken: 'acceptance-token',
        acceptancePermalink: 'https://provider.test/acceptance.pdf',
        personalDataAuthToken: 'personal-data-token',
        personalDataPermalink: 'https://provider.test/personal-data.pdf',
      },
    });
  });

  it('responde 502 sin filtrar los detalles internos si el proveedor falla', async () => {
    gateway.failNextWith(paymentProviderUnavailable({ secret: 'internal-detail' }));
    const res = await http().get('/api/checkout/config').expect(502);
    expect(Object.keys(res.body)).toEqual(ENVELOPE_KEYS);
    expect(res.body).toMatchObject({
      status: 502,
      code: 'PAYMENT_PROVIDER_UNAVAILABLE',
      data: null,
    });
    expect(JSON.stringify(res.body)).not.toContain('internal-detail');
  });

  it('documenta la operación en swagger', async () => {
    const { body } = await http().get('/api/docs-json').expect(200);
    const op = body.paths['/api/checkout/config'].get;
    expect(op.operationId).toBe('Checkout_getConfig');
    expect(op.tags).toEqual(['Checkout']);
    expect(Object.keys(op.responses).sort()).toEqual(['200', '429', '500', '502']);
    for (const response of Object.values<{ content: Record<string, { examples?: object }> }>(
      op.responses,
    )) {
      expect(
        Object.keys(response.content['application/json']?.examples ?? {}).length,
      ).toBeGreaterThan(0);
    }
    expect(Object.keys(op.responses['502'].content['application/json'].examples)).toEqual([
      'providerUnavailable',
      'providerConfig',
    ]);
    expect(body.tags.map((t: { name: string }) => t.name)).toContain('Checkout');
  });
});
