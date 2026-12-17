import type { CreateTransactionInput } from './create-transaction.input';
import { CreateTransaction } from './create-transaction.use-case';
import { requestHash } from './request-hash';
import { FixedClock } from '../../../test/fakes/fixed-clock';
import { InMemoryCustomerRepository } from '../../../test/fakes/in-memory-customer.repository';
import { InMemoryDeliveryRepository } from '../../../test/fakes/in-memory-delivery.repository';
import { InMemoryPaymentGateway } from '../../../test/fakes/in-memory-payment-gateway';
import { InMemoryProductRepository } from '../../../test/fakes/in-memory-product.repository';
import { InMemoryStockRepository } from '../../../test/fakes/in-memory-stock.repository';
import { InMemoryTransactionRepository } from '../../../test/fakes/in-memory-transaction.repository';
import { InMemoryUnitOfWork } from '../../../test/fakes/in-memory-unit-of-work';
import { SequentialIdGenerator } from '../../../test/fakes/sequential-id-generator';
import type { CardPaymentInput } from '../../payment/domain/payment-gateway';
import { Product } from '../../product/domain/product';
import { paymentProviderUnavailable, paymentRejected } from '../../shared/domain/domain-error';

const NOW = new Date('2026-12-17T10:00:00.000Z');
const BASE_FEE = 300000;
const DELIVERY_FEE = 1000000;

function product(priceInCents: number, stock: number): Product {
  const r = Product.create({
    id: 'p1',
    name: 'Producto',
    description: 'Descripción',
    priceInCents,
    currency: 'COP',
    stock,
    imageUrl: '/images/p1.webp',
  });
  if (!r.ok) throw new Error('invalid fixture');
  return r.value;
}

function setup(options: { priceInCents?: number; stock?: number } = {}) {
  const products = new InMemoryProductRepository([
    product(options.priceInCents ?? 5000000, options.stock ?? 5),
  ]);
  const ids = new SequentialIdGenerator();
  const repos = {
    products,
    stock: new InMemoryStockRepository(products),
    customers: new InMemoryCustomerRepository(ids),
    transactions: new InMemoryTransactionRepository(),
    deliveries: new InMemoryDeliveryRepository(),
  };
  const gateway = new InMemoryPaymentGateway();
  const useCase = new CreateTransaction({
    uow: new InMemoryUnitOfWork(repos),
    products: repos.products,
    transactions: repos.transactions,
    deliveries: repos.deliveries,
    gateway,
    clock: new FixedClock(NOW),
    ids,
    baseFeeInCents: BASE_FEE,
    deliveryFeeInCents: DELIVERY_FEE,
  });
  return { useCase, repos, gateway };
}

function input(overrides: Partial<CreateTransactionInput> = {}): CreateTransactionInput {
  return {
    idempotencyKey: 'key-1',
    productId: 'p1',
    quantity: 2,
    customer: { fullName: 'Ana Pérez', email: 'ana@example.com', phone: '3001234567' },
    delivery: { addressLine: 'Calle 1 # 2-3', city: 'Bogotá', region: 'Cundinamarca' },
    payment: {
      cardToken: 'tok_1',
      cardBrand: 'VISA',
      cardLast4: '4242',
      installments: 3,
      acceptanceToken: 'acc',
      personalDataAuthToken: 'pda',
    },
    ...overrides,
  };
}

describe('CreateTransaction', () => {
  it('creates a PENDING transaction, reserves stock and charges the provider', async () => {
    const { useCase, repos, gateway } = setup();
    const result = await useCase.execute(input());

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.replayed).toBe(false);
    expect(result.value.transaction).toMatchObject({
      status: 'PENDING',
      quantity: 2,
      installments: 3,
      amounts: { totalInCents: 11300000 },
    });
    expect(result.value.transaction.reference).toMatch(/^CC-/);
    expect(result.value.transaction.deliveryId).not.toBeNull();
    expect(repos.products.peek('p1')?.stock).toBe(3);

    const [call] = gateway.callsTo('createCardPayment');
    const sent = call?.args[0] as CardPaymentInput;
    expect(sent).toMatchObject({
      reference: result.value.transaction.reference,
      amountInCents: 11300000,
      currency: 'COP',
      customerEmail: 'ana@example.com',
      cardToken: 'tok_1',
      installments: 3,
      acceptanceToken: 'acc',
      personalDataAuthToken: 'pda',
    });
    const stored = await repos.transactions.findById(result.value.transaction.id);
    expect(stored?.providerTransactionId).toBe('provider-tx-1');
    expect(stored?.requestHash).toBe(requestHash(input()));
  });

  it('applies a final status returned by the provider', async () => {
    const { useCase, repos, gateway } = setup();
    gateway.createResponse = {
      ok: true,
      value: { providerTransactionId: 'prov-9', status: 'APPROVED' },
    };
    const result = await useCase.execute(input());

    expect(result.ok && result.value.transaction.status).toBe('APPROVED');
    expect(repos.products.peek('p1')?.stock).toBe(3);
    const id = result.ok ? result.value.transaction.id : '';
    expect((await repos.transactions.findById(id))?.providerTransactionId).toBe('prov-9');
    expect((await repos.deliveries.findByTransactionId(id))?.status).toBe('ASSIGNED');
  });

  it('replays the same key and input without charging or reserving again', async () => {
    const { useCase, repos, gateway } = setup();
    const first = await useCase.execute(input());
    const second = await useCase.execute(
      input({ payment: { ...input().payment, cardToken: 'tok_other' } }),
    );

    expect(second.ok && second.value.replayed).toBe(true);
    expect(second.ok && first.ok && second.value.transaction.id).toBe(
      first.ok ? first.value.transaction.id : null,
    );
    expect(gateway.callsTo('createCardPayment')).toHaveLength(1);
    expect(repos.products.peek('p1')?.stock).toBe(3);
  });

  it('rejects the same key with another request as IDEMPOTENCY_CONFLICT', async () => {
    const { useCase } = setup();
    await useCase.execute(input());
    const result = await useCase.execute(input({ quantity: 1 }));

    expect(!result.ok && result.error.code).toBe('IDEMPOTENCY_CONFLICT');
  });

  describe('when a concurrent request wins the idempotency key', () => {
    /** The pre-check misses the winner (as in a real race); the insert then collides. */
    async function raceAgainstWinner(loser: CreateTransactionInput) {
      const { useCase, repos, gateway } = setup();
      const winner = await useCase.execute(input());
      jest.spyOn(repos.transactions, 'findByIdempotencyKey').mockResolvedValueOnce(null);
      const result = await useCase.execute(loser);
      return { result, winner, repos, gateway };
    }

    it('replays the winning transaction and reverts the reserved stock', async () => {
      const { result, winner, repos, gateway } = await raceAgainstWinner(input());

      expect(result.ok && result.value.replayed).toBe(true);
      expect(result.ok && winner.ok && result.value.transaction.id).toBe(
        winner.ok ? winner.value.transaction.id : null,
      );
      expect(repos.products.peek('p1')?.stock).toBe(3);
      expect(gateway.callsTo('createCardPayment')).toHaveLength(1);
    });

    it('answers IDEMPOTENCY_CONFLICT when the body differs', async () => {
      const { result, repos } = await raceAgainstWinner(input({ quantity: 1 }));

      expect(!result.ok && result.error.code).toBe('IDEMPOTENCY_CONFLICT');
      expect(repos.products.peek('p1')?.stock).toBe(3);
    });

    it('surfaces the collision if the retry still finds nothing', async () => {
      const { useCase, repos } = setup();
      await useCase.execute(input());
      jest.spyOn(repos.transactions, 'findByIdempotencyKey').mockResolvedValue(null);
      const result = await useCase.execute(input());

      expect(!result.ok && result.error.code).toBe('IDEMPOTENCY_KEY_TAKEN');
      expect(repos.products.peek('p1')?.stock).toBe(3);
    });
  });

  it('returns PRODUCT_NOT_FOUND for an unknown product', async () => {
    const { useCase } = setup();
    const result = await useCase.execute(input({ productId: 'nope' }));

    expect(!result.ok && result.error.code).toBe('PRODUCT_NOT_FOUND');
  });

  it('returns OUT_OF_STOCK with the available units and creates nothing', async () => {
    const { useCase, repos, gateway } = setup({ stock: 1 });
    const result = await useCase.execute(input());

    expect(!result.ok && result.error.code).toBe('OUT_OF_STOCK');
    expect(!result.ok && result.error.details?.available).toBe(1);
    expect(await repos.transactions.findByIdempotencyKey('key-1')).toBeNull();
    expect(gateway.callsTo('createCardPayment')).toHaveLength(0);
  });

  it('turns PAYMENT_REJECTED into ERROR, cancels the delivery and restores the stock', async () => {
    const { useCase, repos, gateway } = setup();
    gateway.createResponse = { ok: false, error: paymentRejected() };
    const result = await useCase.execute(input());

    expect(!result.ok && result.error.code).toBe('PAYMENT_REJECTED');
    const id = !result.ok ? (result.error.details?.transactionId as string) : '';
    expect(id).toBeDefined();
    expect((await repos.transactions.findById(id))?.status).toBe('ERROR');
    expect((await repos.deliveries.findByTransactionId(id))?.status).toBe('CANCELLED');
    expect(repos.products.peek('p1')?.stock).toBe(5);
  });

  it('treats PROVIDER_CONFIG as a definitive failure', async () => {
    const { useCase, repos, gateway } = setup();
    gateway.createResponse = {
      ok: false,
      error: paymentProviderUnavailable({ reason: 'PROVIDER_CONFIG' }),
    };
    const result = await useCase.execute(input());

    expect(!result.ok && result.error.code).toBe('PAYMENT_PROVIDER_UNAVAILABLE');
    const id = !result.ok ? (result.error.details?.transactionId as string) : '';
    expect((await repos.transactions.findById(id))?.status).toBe('ERROR');
    expect((await repos.deliveries.findByTransactionId(id))?.status).toBe('CANCELLED');
    expect(repos.products.peek('p1')?.stock).toBe(5);
  });

  it('keeps the transaction PENDING and the stock reserved when the outcome is unknown', async () => {
    const { useCase, repos, gateway } = setup();
    gateway.createResponse = { ok: false, error: paymentProviderUnavailable() };
    const result = await useCase.execute(input());

    expect(!result.ok && result.error.code).toBe('PAYMENT_PROVIDER_UNAVAILABLE');
    const id = !result.ok ? (result.error.details?.transactionId as string) : '';
    expect(id).toBeDefined();
    expect((await repos.transactions.findById(id))?.status).toBe('PENDING');
    expect((await repos.deliveries.findByTransactionId(id))?.status).toBe('PENDING');
    expect(repos.products.peek('p1')?.stock).toBe(3);
  });

  it('reuses an existing customer and updates name and phone', async () => {
    const { useCase, repos } = setup();
    await useCase.execute(input());
    await useCase.execute(
      input({
        idempotencyKey: 'key-2',
        customer: { fullName: 'Ana M. Pérez', email: 'ana@example.com', phone: '3109998888' },
      }),
    );

    const customer = await repos.customers.findByEmail('ana@example.com');
    expect(customer).toMatchObject({ fullName: 'Ana M. Pérez', phone: '3109998888' });
    const first = await repos.transactions.findByIdempotencyKey('key-1');
    const second = await repos.transactions.findByIdempotencyKey('key-2');
    expect(second?.customerId).toBe(first?.customerId);
  });

  it('rolls back the reservation when the transaction data is invalid', async () => {
    const { useCase, repos, gateway } = setup();
    const base = input();
    const result = await useCase.execute(input({ payment: { ...base.payment, installments: 0 } }));

    expect(!result.ok && result.error.code).toBe('VALIDATION');
    expect(repos.products.peek('p1')?.stock).toBe(5);
    expect(gateway.calls).toHaveLength(0);
  });
});

describe('CreateTransaction minimum total', () => {
  it('returns VALIDATION before reserving or calling the gateway', async () => {
    const products = new InMemoryProductRepository([product(1000, 5)]);
    const ids = new SequentialIdGenerator();
    const repos = {
      products,
      stock: new InMemoryStockRepository(products),
      customers: new InMemoryCustomerRepository(ids),
      transactions: new InMemoryTransactionRepository(),
      deliveries: new InMemoryDeliveryRepository(),
    };
    const gateway = new InMemoryPaymentGateway();
    const useCase = new CreateTransaction({
      uow: new InMemoryUnitOfWork(repos),
      products,
      transactions: repos.transactions,
      deliveries: repos.deliveries,
      gateway,
      clock: new FixedClock(NOW),
      ids,
      baseFeeInCents: 0,
      deliveryFeeInCents: 0,
    });
    const result = await useCase.execute(input({ quantity: 1 }));

    expect(!result.ok && result.error.code).toBe('VALIDATION');
    expect(products.peek('p1')?.stock).toBe(5);
    expect(gateway.calls).toHaveLength(0);
  });
});
