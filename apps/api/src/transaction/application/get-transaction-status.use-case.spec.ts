import { GetTransactionStatus } from './get-transaction-status.use-case';
import { FixedClock } from '../../../test/fakes/fixed-clock';
import { InMemoryCustomerRepository } from '../../../test/fakes/in-memory-customer.repository';
import { InMemoryDeliveryRepository } from '../../../test/fakes/in-memory-delivery.repository';
import { InMemoryPaymentGateway } from '../../../test/fakes/in-memory-payment-gateway';
import { InMemoryProductRepository } from '../../../test/fakes/in-memory-product.repository';
import { InMemoryStockRepository } from '../../../test/fakes/in-memory-stock.repository';
import { InMemoryTransactionRepository } from '../../../test/fakes/in-memory-transaction.repository';
import { InMemoryUnitOfWork } from '../../../test/fakes/in-memory-unit-of-work';
import { makeProduct } from '../../../test/fakes/product-fixtures';
import { SequentialIdGenerator } from '../../../test/fakes/sequential-id-generator';
import { Delivery } from '../../delivery/domain/delivery';
import { paymentProviderUnavailable } from '../../shared/domain/domain-error';
import { Transaction, calculateAmounts } from '../domain/transaction';
import type { TransactionStatus } from '../domain/transaction-status';

const NOW = new Date('2026-12-17T10:05:00.000Z');
const CREATED = new Date('2026-12-17T10:00:00.000Z');
const TX_ID = 'tx-1';
const PROVIDER_ID = 'prov-1';

async function setup(
  options: { status?: TransactionStatus; providerId?: string | null; stock?: number } = {},
) {
  const product = makeProduct(1, { stock: 3 });
  const products = new InMemoryProductRepository([product]);
  const repos = {
    products,
    stock: new InMemoryStockRepository(products),
    customers: new InMemoryCustomerRepository(new SequentialIdGenerator()),
    transactions: new InMemoryTransactionRepository(),
    deliveries: new InMemoryDeliveryRepository(),
  };
  const pending = Transaction.create({
    id: TX_ID,
    reference: 'ref-1',
    productId: product.id,
    customerId: 'c1',
    quantity: 2,
    amounts: calculateAmounts(1000000, 2, 300000, 1000000),
    installments: 1,
    status: 'PENDING',
    providerTransactionId: options.providerId === undefined ? PROVIDER_ID : options.providerId,
    cardBrand: 'VISA',
    cardLast4: '4242',
    idempotencyKey: 'key-1',
    requestHash: 'hash',
    createdAt: CREATED,
    updatedAt: CREATED,
  });
  const delivery = Delivery.create({
    id: 'd1',
    transactionId: TX_ID,
    customerId: 'c1',
    addressLine: 'Calle 1 # 2-3',
    city: 'Bogotá',
    region: 'Cundinamarca',
    status: 'PENDING',
  });
  if (!pending.ok || !delivery.ok) throw new Error('invalid fixture');
  await repos.transactions.save(pending.value);
  await repos.deliveries.save(delivery.value);
  if (options.status && options.status !== 'PENDING') {
    await repos.transactions.resolveIfPending(TX_ID, options.status, CREATED);
  }
  const gateway = new InMemoryPaymentGateway();
  const useCase = new GetTransactionStatus({
    uow: new InMemoryUnitOfWork(repos),
    transactions: repos.transactions,
    deliveries: repos.deliveries,
    gateway,
    clock: new FixedClock(NOW),
  });
  return { useCase, repos, gateway, productId: product.id };
}

describe('GetTransactionStatus', () => {
  it('returns TRANSACTION_NOT_FOUND when the transaction does not exist', async () => {
    const { useCase } = await setup();
    const result = await useCase.execute('missing');
    expect(!result.ok && result.error.code).toBe('TRANSACTION_NOT_FOUND');
  });

  it('syncs a PENDING transaction approved by the provider', async () => {
    const { useCase, repos, gateway, productId } = await setup();
    gateway.paymentResponse = {
      ok: true,
      value: { providerTransactionId: PROVIDER_ID, status: 'APPROVED' },
    };
    const result = await useCase.execute(TX_ID);

    expect(result.ok && result.value.status).toBe('APPROVED');
    expect(gateway.callsTo('getPayment')[0]?.args).toEqual([PROVIDER_ID]);
    expect((await repos.deliveries.findByTransactionId(TX_ID))?.status).toBe('ASSIGNED');
    expect(repos.products.peek(productId)?.stock).toBe(3);
  });

  it('restores the stock only once when the provider declines and it is queried twice', async () => {
    const { useCase, repos, gateway, productId } = await setup();
    gateway.paymentResponse = {
      ok: true,
      value: { providerTransactionId: PROVIDER_ID, status: 'DECLINED' },
    };
    const first = await useCase.execute(TX_ID);
    const second = await useCase.execute(TX_ID);

    expect(first.ok && first.value.status).toBe('DECLINED');
    expect(second.ok && second.value.status).toBe('DECLINED');
    expect(repos.products.peek(productId)?.stock).toBe(5);
    expect((await repos.deliveries.findByTransactionId(TX_ID))?.status).toBe('CANCELLED');
  });

  it('keeps PENDING when the provider still reports PENDING', async () => {
    const { useCase } = await setup();
    const result = await useCase.execute(TX_ID);
    expect(result.ok && result.value.status).toBe('PENDING');
  });

  it.each([
    ['unavailable', paymentProviderUnavailable()],
    ['misconfigured', paymentProviderUnavailable({ reason: 'PROVIDER_CONFIG' })],
  ])('answers ok with PENDING and keeps the stock when the gateway is %s', async (_n, error) => {
    const { useCase, repos, gateway, productId } = await setup();
    gateway.failNextWith(error);
    const result = await useCase.execute(TX_ID);

    expect(result.ok && result.value.status).toBe('PENDING');
    expect(repos.products.peek(productId)?.stock).toBe(3);
  });

  it('does not call the gateway when the transaction is already final', async () => {
    const { useCase, gateway } = await setup({ status: 'APPROVED' });
    const result = await useCase.execute(TX_ID);

    expect(result.ok && result.value.status).toBe('APPROVED');
    expect(gateway.callsTo('getPayment')).toHaveLength(0);
  });

  it('does not call the gateway when a PENDING transaction has no provider id yet', async () => {
    const { useCase, gateway } = await setup({ providerId: null });
    const result = await useCase.execute(TX_ID);

    expect(result.ok && result.value.status).toBe('PENDING');
    expect(gateway.callsTo('getPayment')).toHaveLength(0);
  });
});
