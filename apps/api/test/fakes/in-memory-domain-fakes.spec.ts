import { FixedClock } from './fixed-clock';
import { InMemoryCustomerRepository } from './in-memory-customer.repository';
import { InMemoryDeliveryRepository } from './in-memory-delivery.repository';
import { InMemoryProductRepository } from './in-memory-product.repository';
import { InMemoryStockRepository } from './in-memory-stock.repository';
import { InMemoryTransactionRepository } from './in-memory-transaction.repository';
import { InMemoryUnitOfWork } from './in-memory-unit-of-work';
import { makeProduct } from './product-fixtures';
import { SequentialIdGenerator } from './sequential-id-generator';
import { Customer } from '../../src/customer/domain/customer';
import { Delivery } from '../../src/delivery/domain/delivery';
import { validationError } from '../../src/shared/domain/domain-error';
import { err, ok } from '../../src/shared/domain/result';
import { Transaction, calculateAmounts } from '../../src/transaction/domain/transaction';

const NOW = new Date('2026-12-17T10:00:00.000Z');

function makeTransaction(id: string, key: string, createdAt = NOW): Transaction {
  const r = Transaction.create({
    id,
    reference: `ref-${id}`,
    productId: 'p',
    customerId: 'c',
    quantity: 1,
    amounts: calculateAmounts(100, 1, 10, 20),
    installments: 1,
    status: 'PENDING',
    providerTransactionId: null,
    cardBrand: 'VISA',
    cardLast4: '4242',
    idempotencyKey: key,
    requestHash: 'h',
    createdAt,
    updatedAt: createdAt,
  });
  if (!r.ok) throw new Error('invalid fixture');
  return r.value;
}

function makeDelivery(id: string, transactionId: string): Delivery {
  const r = Delivery.create({
    id,
    transactionId,
    customerId: 'c',
    addressLine: 'Calle 1',
    city: 'Bogotá',
    region: 'Cundinamarca',
    status: 'PENDING',
  });
  if (!r.ok) throw new Error('invalid fixture');
  return r.value;
}

describe('FixedClock and SequentialIdGenerator', () => {
  it('returns a fixed time that can advance', () => {
    const clock = new FixedClock(NOW);
    expect(clock.now()).toEqual(NOW);
    clock.advance(1000);
    expect(clock.now().getTime()).toBe(NOW.getTime() + 1000);
  });

  it('returns sequential ids', () => {
    const ids = new SequentialIdGenerator();
    expect(ids.uuid()).toBe('00000000-0000-4000-8000-000000000001');
    expect(ids.uuid()).toBe('00000000-0000-4000-8000-000000000002');
  });
});

describe('InMemoryTransactionRepository', () => {
  it('saves and finds by id and idempotency key', async () => {
    const repo = new InMemoryTransactionRepository();
    await repo.save(makeTransaction('t1', 'k1'));
    expect((await repo.findById('t1'))?.id).toBe('t1');
    expect((await repo.findByIdempotencyKey('k1'))?.id).toBe('t1');
    expect(await repo.findById('x')).toBeNull();
    expect(await repo.findByIdempotencyKey('x')).toBeNull();
  });

  it('refuses a second transaction with a taken idempotency key', async () => {
    const repo = new InMemoryTransactionRepository();
    await repo.save(makeTransaction('t1', 'k1'));
    const dup = await repo.save(makeTransaction('t2', 'k1'));
    expect(!dup.ok && dup.error.code).toBe('IDEMPOTENCY_KEY_TAKEN');
    expect(await repo.findById('t2')).toBeNull();
    expect((await repo.save(makeTransaction('t1', 'k1'))).ok).toBe(true);
  });

  it('resolves a pending transaction only once under concurrency', async () => {
    const repo = new InMemoryTransactionRepository();
    await repo.save(makeTransaction('t1', 'k1'));
    const results = await Promise.all([
      repo.resolveIfPending('t1', 'APPROVED', NOW),
      repo.resolveIfPending('t1', 'DECLINED', NOW),
    ]);
    expect([...results].sort()).toEqual([false, true]);
    expect((await repo.findById('t1'))?.status).toBe('APPROVED');
  });

  it('returns false when the transaction does not exist', async () => {
    expect(await new InMemoryTransactionRepository().resolveIfPending('x', 'ERROR', NOW)).toBe(
      false,
    );
  });

  it('finds pending transactions older than a date', async () => {
    const repo = new InMemoryTransactionRepository();
    const old = new Date('2026-12-17T09:00:00.000Z');
    await repo.save(makeTransaction('old', 'k1', old));
    await repo.save(makeTransaction('new', 'k2', NOW));
    await repo.save(makeTransaction('done', 'k3', old));
    await repo.resolveIfPending('done', 'APPROVED', NOW);
    const found = await repo.findPendingOlderThan(new Date('2026-12-17T09:30:00.000Z'));
    expect(found.map((t) => t.id)).toEqual(['old']);
  });
});

describe('InMemoryStockRepository', () => {
  it('reserves only while there is stock, even concurrently', async () => {
    const product = makeProduct(1, { stock: 1 });
    const products = new InMemoryProductRepository([product]);
    const stock = new InMemoryStockRepository(products);
    const results = await Promise.all([stock.reserve(product.id, 1), stock.reserve(product.id, 1)]);
    expect([...results].sort()).toEqual([false, true]);
    expect((await products.findById(product.id))?.stock).toBe(0);
  });

  it('releases stock and rejects unknown products', async () => {
    const product = makeProduct(1, { stock: 1 });
    const products = new InMemoryProductRepository([product]);
    const stock = new InMemoryStockRepository(products);
    await stock.reserve(product.id, 1);
    await stock.release(product.id, 1);
    expect((await products.findById(product.id))?.stock).toBe(1);
    expect(await stock.reserve('missing', 1)).toBe(false);
    await expect(stock.release('missing', 1)).resolves.toBeUndefined();
  });
});

describe('InMemoryCustomerRepository', () => {
  it('upserts by email keeping the id', async () => {
    const ids = new SequentialIdGenerator();
    const repo = new InMemoryCustomerRepository(ids);
    const first = await repo.upsertByEmail({
      fullName: 'Ana',
      email: 'ana@example.com',
      phone: '3001234567',
    });
    const second = await repo.upsertByEmail({
      fullName: 'Ana María',
      email: 'ana@example.com',
      phone: '3109876543',
    });
    expect(second.id).toBe(first.id);
    expect(second.fullName).toBe('Ana María');
    expect(second.phone).toBe('3109876543');
    expect(await repo.findById(first.id)).toEqual(second);
    expect(await repo.findById('x')).toBeNull();
  });

  it('can be seeded with customers', async () => {
    const c = Customer.create({
      id: 'c1',
      fullName: 'Ana',
      email: 'ana@example.com',
      phone: '3001234567',
    });
    if (!c.ok) throw new Error('invalid fixture');
    const repo = new InMemoryCustomerRepository(new SequentialIdGenerator(), [c.value]);
    expect((await repo.findById('c1'))?.email).toBe('ana@example.com');
  });
});

describe('InMemoryDeliveryRepository', () => {
  it('saves, updates and finds by id and transaction', async () => {
    const repo = new InMemoryDeliveryRepository();
    const d = makeDelivery('d1', 't1');
    await repo.save(d);
    const assigned = d.assign();
    if (!assigned.ok) throw new Error('unexpected');
    await repo.save(assigned.value);
    expect((await repo.findById('d1'))?.status).toBe('ASSIGNED');
    expect((await repo.findByTransactionId('t1'))?.id).toBe('d1');
    expect(await repo.findById('x')).toBeNull();
    expect(await repo.findByTransactionId('x')).toBeNull();
  });
});

describe('InMemoryUnitOfWork', () => {
  function setup() {
    const product = makeProduct(1, { stock: 3 });
    const products = new InMemoryProductRepository([product]);
    const stock = new InMemoryStockRepository(products);
    const customers = new InMemoryCustomerRepository(new SequentialIdGenerator());
    const transactions = new InMemoryTransactionRepository();
    const deliveries = new InMemoryDeliveryRepository();
    const uow = new InMemoryUnitOfWork({ products, stock, customers, transactions, deliveries });
    return { product, products, customers, transactions, deliveries, uow };
  }

  it('keeps the changes when work returns ok', async () => {
    const { product, products, transactions, uow } = setup();
    const result = await uow.run(async (r) => {
      await r.stock.reserve(product.id, 2);
      await r.transactions.save(makeTransaction('t1', 'k1'));
      return ok('done');
    });
    expect(result).toEqual({ ok: true, value: 'done' });
    expect((await products.findById(product.id))?.stock).toBe(1);
    expect(await transactions.findById('t1')).not.toBeNull();
  });

  it('rolls back stock and records when work returns err', async () => {
    const { product, products, customers, transactions, deliveries, uow } = setup();
    const result = await uow.run(async (r) => {
      await r.stock.reserve(product.id, 2);
      await r.transactions.save(makeTransaction('t1', 'k1'));
      await r.deliveries.save(makeDelivery('d1', 't1'));
      await r.customers.upsertByEmail({
        fullName: 'Ana',
        email: 'ana@example.com',
        phone: '3001234567',
      });
      return err(validationError('boom'));
    });
    expect(result.ok).toBe(false);
    expect((await products.findById(product.id))?.stock).toBe(3);
    expect(await transactions.findById('t1')).toBeNull();
    expect(await deliveries.findById('d1')).toBeNull();
    expect(await customers.findByEmail('ana@example.com')).toBeNull();
  });

  it('rolls back and rethrows when work throws', async () => {
    const { product, products, uow } = setup();
    await expect(
      uow.run(async (r) => {
        await r.stock.reserve(product.id, 1);
        throw new Error('crash');
      }),
    ).rejects.toThrow('crash');
    expect((await products.findById(product.id))?.stock).toBe(3);
  });
});
