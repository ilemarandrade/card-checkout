import { InMemoryPaymentGateway } from './in-memory-payment-gateway';
import type { CardPaymentInput } from '../../src/payment/domain/payment-gateway';
import { paymentProviderUnavailable, paymentRejected } from '../../src/shared/domain/domain-error';
import { err, ok } from '../../src/shared/domain/result';

const input: CardPaymentInput = {
  reference: 'CC-1',
  amountInCents: 500000,
  currency: 'COP',
  customerEmail: 'ana@mail.com',
  cardToken: 'tok',
  installments: 1,
  acceptanceToken: 'a',
  personalDataAuthToken: 'p',
};

describe('InMemoryPaymentGateway', () => {
  it('answers the four operations with defaults and records the calls', async () => {
    const gateway = new InMemoryPaymentGateway();
    expect((await gateway.getAcceptance()).ok).toBe(true);
    expect(await gateway.createCardPayment(input)).toEqual(
      ok({ providerTransactionId: 'provider-tx-1', status: 'PENDING' }),
    );
    expect((await gateway.getPayment('provider-tx-1')).ok).toBe(true);
    expect(await gateway.findPaymentByReference('CC-1')).toEqual(ok(null));
    expect(gateway.calls.map((call) => call.operation)).toEqual([
      'getAcceptance',
      'createCardPayment',
      'getPayment',
      'findPaymentByReference',
    ]);
    expect(gateway.callsTo('createCardPayment')[0]?.args).toEqual([input]);
  });

  it('returns the configured response per operation', async () => {
    const gateway = new InMemoryPaymentGateway();
    gateway.createResponse = err(paymentRejected());
    gateway.paymentResponse = ok({ providerTransactionId: 'x', status: 'APPROVED' });
    gateway.findResponse = ok({ providerTransactionId: 'y', status: 'DECLINED' });
    expect((await gateway.createCardPayment(input)).ok).toBe(false);
    expect(await gateway.getPayment('x')).toEqual(
      ok({ providerTransactionId: 'x', status: 'APPROVED' }),
    );
    expect(await gateway.findPaymentByReference('CC-1')).toEqual(
      ok({ providerTransactionId: 'y', status: 'DECLINED' }),
    );
  });

  it('fails only the next call with failNextWith', async () => {
    const gateway = new InMemoryPaymentGateway();
    const failure = paymentProviderUnavailable({ reason: 'PROVIDER_CONFIG' });
    gateway.failNextWith(failure);
    expect(await gateway.getAcceptance()).toEqual(err(failure));
    expect((await gateway.getAcceptance()).ok).toBe(true);
  });
});
