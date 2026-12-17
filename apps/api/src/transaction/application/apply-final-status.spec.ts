import { applyFinalStatus } from './apply-final-status';
import { InMemoryCustomerRepository } from '../../../test/fakes/in-memory-customer.repository';
import { InMemoryDeliveryRepository } from '../../../test/fakes/in-memory-delivery.repository';
import { InMemoryProductRepository } from '../../../test/fakes/in-memory-product.repository';
import { InMemoryStockRepository } from '../../../test/fakes/in-memory-stock.repository';
import { InMemoryTransactionRepository } from '../../../test/fakes/in-memory-transaction.repository';
import { InMemoryUnitOfWork } from '../../../test/fakes/in-memory-unit-of-work';
import { makeProduct } from '../../../test/fakes/product-fixtures';
import { SequentialIdGenerator } from '../../../test/fakes/sequential-id-generator';
import { Delivery } from '../../delivery/domain/delivery';
import { Transaction, calculateAmounts } from '../domain/transaction';

const NOW = new Date('2026-12-17T10:05:00.000Z');
const CREATED = new Date('2026-12-17T10:00:00.000Z');
const TX_ID = 'tx-1';

async function setup(options: { withDelivery?: boolean } = {}) {
  const product = makeProduct(1, { stock: 3 });
  const products = new InMemoryProductRepository([product]);
  const repos = {
    products,
    stock: new InMemoryStockRepository(products),
    customers: new InMemoryCustomerRepository(new SequentialIdGenerator()),
    transactions: new InMemoryTransactionRepository(),
    deliveries: new InMemoryDeliveryRepository(),
  };
  const tx = Transaction.create({
    id: TX_ID,
    reference: 'ref-1',
    productId: product.id,
    customerId: 'c1',
    quantity: 2,
    amounts: calculateAmounts(1000000, 2, 300000, 1000000),
    installments: 1,
    status: 'PENDING',
    providerTransactionId: null,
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
  if (!tx.ok || !delivery.ok) throw new Error('invalid fixture');
  await repos.transactions.save(tx.value);
  if (options.withDelivery !== false) await repos.deliveries.save(delivery.value);
  return { repos, uow: new InMemoryUnitOfWork(repos), productId: product.id };
}

describe('applyFinalStatus', () => {
  it('APPROVED assigns the delivery and leaves the stock untouched', async () => {
    const { repos, uow, productId } = await setup();
    const result = await applyFinalStatus(uow, TX_ID, 'APPROVED', NOW);
    expect(result.ok && result.value).toMatchObject({
      id: TX_ID,
      status: 'APPROVED',
      deliveryId: 'd1',
      createdAt: CREATED.toISOString(),
    });
    expect((await repos.deliveries.findById('d1'))?.status).toBe('ASSIGNED');
    expect(repos.products.peek(productId)?.stock).toBe(3);
  });

  it('DECLINED cancels the delivery and releases the stock', async () => {
    const { repos, uow, productId } = await setup();
    const result = await applyFinalStatus(uow, TX_ID, 'DECLINED', NOW);
    expect(result.ok && result.value.status).toBe('DECLINED');
    expect((await repos.deliveries.findById('d1'))?.status).toBe('CANCELLED');
    expect(repos.products.peek(productId)?.stock).toBe(5);
  });

  it('releases the stock once when DECLINED is applied twice in a row', async () => {
    const { repos, uow, productId } = await setup();
    await applyFinalStatus(uow, TX_ID, 'DECLINED', NOW);
    const second = await applyFinalStatus(uow, TX_ID, 'DECLINED', NOW);
    expect(second.ok && second.value.status).toBe('DECLINED');
    expect(repos.products.peek(productId)?.stock).toBe(5);
  });

  it('releases the stock and cancels the delivery once with concurrent calls', async () => {
    const { repos, uow, productId } = await setup();
    const cancel = jest.spyOn(Delivery.prototype, 'cancel');
    const results = await Promise.all([
      applyFinalStatus(uow, TX_ID, 'DECLINED', NOW),
      applyFinalStatus(uow, TX_ID, 'DECLINED', NOW),
    ]);
    expect(results.every((r) => r.ok)).toBe(true);
    expect(repos.products.peek(productId)?.stock).toBe(5);
    expect(cancel).toHaveBeenCalledTimes(1);
    cancel.mockRestore();
  });

  it('keeps the first final status when a different one arrives later', async () => {
    const { repos, uow, productId } = await setup();
    await applyFinalStatus(uow, TX_ID, 'APPROVED', NOW);
    const late = await applyFinalStatus(uow, TX_ID, 'DECLINED', NOW);
    expect(late.ok && late.value.status).toBe('APPROVED');
    expect((await repos.deliveries.findById('d1'))?.status).toBe('ASSIGNED');
    expect(repos.products.peek(productId)?.stock).toBe(3);
  });

  it.each(['VOIDED', 'ERROR'] as const)('%s releases the stock like a decline', async (status) => {
    const { repos, uow, productId } = await setup();
    await applyFinalStatus(uow, TX_ID, status, NOW);
    expect(repos.products.peek(productId)?.stock).toBe(5);
  });

  it('works without a delivery (deliveryId is null)', async () => {
    const { repos, uow, productId } = await setup({ withDelivery: false });
    const result = await applyFinalStatus(uow, TX_ID, 'DECLINED', NOW);
    expect(result.ok && result.value.deliveryId).toBeNull();
    expect(repos.products.peek(productId)?.stock).toBe(5);
  });

  it('returns TRANSACTION_NOT_FOUND for an unknown transaction', async () => {
    const { uow } = await setup();
    const result = await applyFinalStatus(uow, 'missing', 'APPROVED', NOW);
    expect(!result.ok && result.error.code).toBe('TRANSACTION_NOT_FOUND');
  });

  it('rolls everything back when the delivery cannot change state', async () => {
    const { repos, uow, productId } = await setup();
    const assigned = (await repos.deliveries.findById('d1'))?.assign();
    if (!assigned?.ok) throw new Error('invalid fixture');
    await repos.deliveries.save(assigned.value);
    const result = await applyFinalStatus(uow, TX_ID, 'DECLINED', NOW);
    expect(!result.ok && result.error.code).toBe('INVALID_TRANSITION');
    expect((await repos.transactions.findById(TX_ID))?.status).toBe('PENDING');
    expect(repos.products.peek(productId)?.stock).toBe(3);
  });
});
