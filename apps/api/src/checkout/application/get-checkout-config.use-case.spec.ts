import { GetCheckoutConfig } from './get-checkout-config.use-case';
import { InMemoryPaymentGateway } from '../../../test/fakes/in-memory-payment-gateway';
import { testConfig } from '../../../test/http/create-test-app';
import { paymentProviderUnavailable } from '../../shared/domain/domain-error';
import { err } from '../../shared/domain/result';

const fees = {
  baseFeeInCents: testConfig.baseFeeInCents,
  deliveryFeeInCents: testConfig.deliveryFeeInCents,
};

describe('GetCheckoutConfig', () => {
  it('devuelve las tarifas, la moneda y la aceptación del proveedor', async () => {
    const gateway = new InMemoryPaymentGateway();
    const r = await new GetCheckoutConfig(gateway, fees).execute();
    expect(r).toEqual({
      ok: true,
      value: {
        baseFeeInCents: 300000,
        deliveryFeeInCents: 1000000,
        currency: 'COP',
        acceptance: {
          acceptanceToken: 'acceptance-token',
          acceptancePermalink: 'https://provider.test/acceptance.pdf',
          personalDataAuthToken: 'personal-data-token',
          personalDataPermalink: 'https://provider.test/personal-data.pdf',
        },
      },
    });
  });

  it('propaga el error del gateway', async () => {
    const gateway = new InMemoryPaymentGateway();
    const error = paymentProviderUnavailable({ reason: 'timeout' });
    gateway.acceptance = err(error);
    const r = await new GetCheckoutConfig(gateway, fees).execute();
    expect(r).toEqual(err(error));
  });
});
