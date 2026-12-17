import { PrismaClient } from '@prisma/client';

import { createPrismaCustomerRepository } from '../../src/customer/infrastructure/prisma-customer.repository';
import { createPrismaDeliveryRepository } from '../../src/delivery/infrastructure/prisma-delivery.repository';
import { createPrismaProductRepository } from '../../src/product/infrastructure/prisma-product.repository';
import type { CreateTransactionInput } from '../../src/transaction/application/create-transaction.input';
import { CreateTransaction } from '../../src/transaction/application/create-transaction.use-case';
import { createPrismaStockRepository } from '../../src/transaction/infrastructure/prisma-stock.repository';
import { createPrismaTransactionRepository } from '../../src/transaction/infrastructure/prisma-transaction.repository';
import { PrismaUnitOfWork } from '../../src/transaction/infrastructure/prisma-unit-of-work';
import { FixedClock } from '../fakes/fixed-clock';
import { InMemoryPaymentGateway } from '../fakes/in-memory-payment-gateway';
import { SequentialIdGenerator } from '../fakes/sequential-id-generator';

const PRODUCT_ID = '0f8b6d4e-1a2b-4c3d-8e9f-000000000011';

const input: CreateTransactionInput = {
  idempotencyKey: 'race-key',
  productId: PRODUCT_ID,
  quantity: 2,
  customer: { fullName: 'Ana Pérez', email: 'ana@example.com', phone: '3001234567' },
  delivery: { addressLine: 'Calle 1 # 2-3', city: 'Bogotá', region: 'Cundinamarca' },
  payment: {
    cardToken: 'tok_1',
    cardBrand: 'VISA',
    cardLast4: '4242',
    installments: 1,
    acceptanceToken: 'acc',
    personalDataAuthToken: 'pda',
  },
};

describe('CreateTransaction idempotency race (real database)', () => {
  const prisma = new PrismaClient();
  const transactionsRepo = createPrismaTransactionRepository(prisma);
  const useCase = new CreateTransaction({
    uow: new PrismaUnitOfWork(prisma, {
      products: createPrismaProductRepository,
      stock: createPrismaStockRepository,
      customers: createPrismaCustomerRepository,
      transactions: createPrismaTransactionRepository,
      deliveries: createPrismaDeliveryRepository,
    }),
    products: createPrismaProductRepository(prisma),
    transactions: transactionsRepo,
    deliveries: createPrismaDeliveryRepository(prisma),
    gateway: new InMemoryPaymentGateway(),
    clock: new FixedClock(new Date('2026-12-17T10:00:00.000Z')),
    ids: new SequentialIdGenerator(),
    baseFeeInCents: 300000,
    deliveryFeeInCents: 1000000,
  });

  beforeAll(async () => {
    await prisma.$connect();
  });

  beforeEach(async () => {
    await prisma.delivery.deleteMany();
    await prisma.transaction.deleteMany();
    await prisma.customer.deleteMany();
    await prisma.product.deleteMany();
    await prisma.product.create({
      data: {
        id: PRODUCT_ID,
        name: 'Producto',
        description: 'Descripción',
        priceInCents: 5000000,
        stock: 5,
        imageUrl: '/images/products/x.webp',
      },
    });
  });

  afterAll(async () => {
    await prisma.delivery.deleteMany();
    await prisma.transaction.deleteMany();
    await prisma.customer.deleteMany();
    await prisma.product.deleteMany();
    await prisma.$disconnect();
  });

  it('two parallel requests with the same key and body create one transaction and take stock once', async () => {
    const [a, b] = await Promise.all([useCase.execute(input), useCase.execute(input)]);

    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    expect(a.value.transaction.id).toBe(b.value.transaction.id);
    expect([a.value.replayed, b.value.replayed].sort()).toEqual([false, true]);
    expect(await prisma.transaction.count()).toBe(1);
    expect(await prisma.delivery.count()).toBe(1);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: PRODUCT_ID } })).stock).toBe(3);
  });

  it('answers IDEMPOTENCY_CONFLICT to the loser when the body differs', async () => {
    const results = await Promise.all([
      useCase.execute(input),
      useCase.execute({ ...input, quantity: 1 }),
    ]);

    const codes = results.map((r) => (r.ok ? 'OK' : r.error.code)).sort();
    expect(codes).toEqual(['IDEMPOTENCY_CONFLICT', 'OK']);
    expect(await prisma.transaction.count()).toBe(1);
    const winner = results.find((r) => r.ok);
    const quantity = winner?.ok ? winner.value.transaction.quantity : 0;
    expect((await prisma.product.findUniqueOrThrow({ where: { id: PRODUCT_ID } })).stock).toBe(
      5 - quantity,
    );
  });
});
