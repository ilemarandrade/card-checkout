import { ReconcilePendingTransactions } from './reconcile-pending-transactions.use-case';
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
import { idempotencyKeyTaken, paymentProviderUnavailable } from '../../shared/domain/domain-error';
import { Transaction, calculateAmounts } from '../domain/transaction';

const NOW = new Date('2026-12-17T12:00:00.000Z');
const MINUTE = 60_000;

function minutesAgo(minutes: number): Date {
  return new Date(NOW.getTime() - minutes * MINUTE);
}

async function setup() {
  const product = makeProduct(1, { stock: 3 });
  const products = new InMemoryProductRepository([product]);
  const repos = {
    products,
    stock: new InMemoryStockRepository(products),
    customers: new InMemoryCustomerRepository(new SequentialIdGenerator()),
    transactions: new InMemoryTransactionRepository(),
    deliveries: new InMemoryDeliveryRepository(),
  };
  const gateway = new InMemoryPaymentGateway();
  const useCase = new ReconcilePendingTransactions({
    uow: new InMemoryUnitOfWork(repos),
    transactions: repos.transactions,
    gateway,
  });

  async function addPending(id: string, ageMinutes: number, providerId: string | null) {
    const tx = Transaction.create({
      id,
      reference: `ref-${id}`,
      productId: product.id,
      customerId: 'c1',
      quantity: 2,
      amounts: calculateAmounts(1000000, 2, 300000, 1000000),
      installments: 1,
      status: 'PENDING',
      providerTransactionId: providerId,
      cardBrand: 'VISA',
      cardLast4: '4242',
      idempotencyKey: `key-${id}`,
      requestHash: 'hash',
      createdAt: minutesAgo(ageMinutes),
      updatedAt: minutesAgo(ageMinutes),
    });
    const delivery = Delivery.create({
      id: `d-${id}`,
      transactionId: id,
      customerId: 'c1',
      addressLine: 'Calle 1 # 2-3',
      city: 'Bogotá',
      region: 'Cundinamarca',
      status: 'PENDING',
    });
    if (!tx.ok || !delivery.ok) throw new Error('invalid fixture');
    await repos.transactions.save(tx.value);
    await repos.deliveries.save(delivery.value);
  }

  return { useCase, repos, gateway, addPending, productId: product.id };
}

describe('ReconcilePendingTransactions', () => {
  it('leaves untouched a transaction younger than 5 minutes', async () => {
    const { useCase, gateway, addPending } = await setup();
    await addPending('young', 3, 'prov-young');

    const result = await useCase.execute(NOW);

    expect(result).toEqual({ ok: true, value: { checked: 0, resolved: 0 } });
    expect(gateway.calls).toHaveLength(0);
  });

  it('resolves a 6 minute one with id when approved and releases stale ones without reference', async () => {
    const { useCase, repos, gateway, addPending, productId } = await setup();
    await addPending('with-id', 6, 'prov-1');
    await addPending('stale', 20, null);
    gateway.paymentResponse = {
      ok: true,
      value: { providerTransactionId: 'prov-1', status: 'APPROVED' },
    };

    const result = await useCase.execute(NOW);

    expect(result).toEqual({ ok: true, value: { checked: 2, resolved: 2 } });
    expect((await repos.transactions.findById('with-id'))?.status).toBe('APPROVED');
    expect((await repos.transactions.findById('stale'))?.status).toBe('ERROR');
    expect(gateway.callsTo('findPaymentByReference')[0]?.args).toEqual(['ref-stale']);
    expect(repos.products.peek(productId)?.stock).toBe(5);
  });

  it('does not query by reference before 15 minutes without id', async () => {
    const { useCase, gateway, repos, addPending } = await setup();
    await addPending('young-no-id', 10, null);

    const result = await useCase.execute(NOW);

    expect(result).toEqual({ ok: true, value: { checked: 1, resolved: 0 } });
    expect(gateway.callsTo('findPaymentByReference')).toHaveLength(0);
    expect((await repos.transactions.findById('young-no-id'))?.status).toBe('PENDING');
  });

  it('keeps going when getPayment fails for the first transaction', async () => {
    const { useCase, repos, gateway, addPending } = await setup();
    await addPending('first', 9, 'prov-a');
    await addPending('second', 8, 'prov-b');
    gateway.failNextWith(paymentProviderUnavailable());
    gateway.paymentResponse = {
      ok: true,
      value: { providerTransactionId: 'prov-b', status: 'DECLINED' },
    };

    const result = await useCase.execute(NOW);

    expect(result).toEqual({ ok: true, value: { checked: 2, resolved: 1 } });
    expect((await repos.transactions.findById('first'))?.status).toBe('PENDING');
    expect((await repos.transactions.findById('second'))?.status).toBe('DECLINED');
  });

  it('does not resolve when the provider still reports PENDING', async () => {
    const { useCase, addPending } = await setup();
    await addPending('p', 7, 'prov-1');

    const result = await useCase.execute(NOW);

    expect(result).toEqual({ ok: true, value: { checked: 1, resolved: 0 } });
  });

  it('stores the provider id and applies the status when the reference exists', async () => {
    const { useCase, repos, gateway, addPending } = await setup();
    await addPending('orphan', 20, null);
    gateway.findResponse = {
      ok: true,
      value: { providerTransactionId: 'prov-found', status: 'APPROVED' },
    };

    const result = await useCase.execute(NOW);

    const saved = await repos.transactions.findById('orphan');
    expect(result).toEqual({ ok: true, value: { checked: 1, resolved: 1 } });
    expect(saved?.providerTransactionId).toBe('prov-found');
    expect(saved?.status).toBe('APPROVED');
  });

  it('keeps it PENDING when the reference exists but is still pending', async () => {
    const { useCase, repos, gateway, addPending } = await setup();
    await addPending('orphan', 20, null);
    gateway.findResponse = {
      ok: true,
      value: { providerTransactionId: 'prov-found', status: 'PENDING' },
    };

    const result = await useCase.execute(NOW);

    const saved = await repos.transactions.findById('orphan');
    expect(result).toEqual({ ok: true, value: { checked: 1, resolved: 0 } });
    expect(saved?.providerTransactionId).toBe('prov-found');
    expect(saved?.status).toBe('PENDING');
  });

  it('never marks ERROR when the reference lookup fails', async () => {
    const { useCase, repos, gateway, addPending, productId } = await setup();
    await addPending('orphan', 20, null);
    gateway.failNextWith(paymentProviderUnavailable());

    const result = await useCase.execute(NOW);

    expect(result).toEqual({ ok: true, value: { checked: 1, resolved: 0 } });
    expect((await repos.transactions.findById('orphan'))?.status).toBe('PENDING');
    expect(repos.products.peek(productId)?.stock).toBe(3);
  });

  it('does not apply the status when saving the provider id fails', async () => {
    const { useCase, repos, gateway, addPending, productId } = await setup();
    await addPending('orphan', 20, null);
    gateway.findResponse = {
      ok: true,
      value: { providerTransactionId: 'prov-found', status: 'DECLINED' },
    };
    jest
      .spyOn(repos.transactions, 'save')
      .mockResolvedValue({ ok: false, error: idempotencyKeyTaken('key-orphan') });

    const result = await useCase.execute(NOW);

    expect(result).toEqual({ ok: true, value: { checked: 1, resolved: 0 } });
    expect((await repos.transactions.findById('orphan'))?.status).toBe('PENDING');
    expect(repos.products.peek(productId)?.stock).toBe(3);
  });
});
