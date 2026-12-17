import { PrismaClient } from '@prisma/client';

import { createPrismaCustomerRepository } from '../../src/customer/infrastructure/prisma-customer.repository';
import { createPrismaDeliveryRepository } from '../../src/delivery/infrastructure/prisma-delivery.repository';
import { createPrismaProductRepository } from '../../src/product/infrastructure/prisma-product.repository';
import { productNotFound } from '../../src/shared/domain/domain-error';
import { err, ok } from '../../src/shared/domain/result';
import {
  createPrismaStockRepository,
  PrismaStockRepository,
} from '../../src/transaction/infrastructure/prisma-stock.repository';
import {
  createPrismaTransactionRepository,
  PrismaTransactionRepository,
} from '../../src/transaction/infrastructure/prisma-transaction.repository';
import { PrismaUnitOfWork } from '../../src/transaction/infrastructure/prisma-unit-of-work';

const PRODUCT_ID = '0f8b6d4e-1a2b-4c3d-8e9f-000000000001';
const CUSTOMER_ID = '0f8b6d4e-1a2b-4c3d-8e9f-000000000002';
const TRANSACTION_ID = '0f8b6d4e-1a2b-4c3d-8e9f-000000000003';

describe('stock and transaction concurrency (real database)', () => {
  const prisma = new PrismaClient();
  const stock = new PrismaStockRepository(prisma);
  const transactions = new PrismaTransactionRepository(prisma);

  const insertTransaction = (overrides: { quantity?: number; installments?: number } = {}) =>
    prisma.transaction.create({
      data: {
        id: TRANSACTION_ID,
        reference: 'ref-1',
        productId: PRODUCT_ID,
        customerId: CUSTOMER_ID,
        quantity: overrides.quantity ?? 1,
        productAmountInCents: 1000,
        baseFeeInCents: 300000,
        deliveryFeeInCents: 1000000,
        totalInCents: 1301000,
        installments: overrides.installments ?? 1,
        cardBrand: 'VISA',
        cardLast4: '4242',
        idempotencyKey: 'key-1',
        requestHash: 'hash',
      },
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
        priceInCents: 1000,
        stock: 1,
        imageUrl: '/images/products/x.webp',
      },
    });
    await prisma.customer.create({
      data: {
        id: CUSTOMER_ID,
        fullName: 'Ana Pérez',
        email: 'ana@example.com',
        phone: '3001234567',
      },
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('two concurrent reserve(id, 1) on stock 1 give [true, false] and leave stock 0', async () => {
    const results = await Promise.all([stock.reserve(PRODUCT_ID, 1), stock.reserve(PRODUCT_ID, 1)]);
    expect([...results].sort()).toEqual([false, true]);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: PRODUCT_ID } })).stock).toBe(0);
  });

  it('release adds the stock back', async () => {
    await stock.release(PRODUCT_ID, 2);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: PRODUCT_ID } })).stock).toBe(3);
  });

  it('two concurrent resolveIfPending(id, DECLINED) give [true, false]', async () => {
    await insertTransaction();
    const now = new Date();
    const results = await Promise.all([
      transactions.resolveIfPending(TRANSACTION_ID, 'DECLINED', now),
      transactions.resolveIfPending(TRANSACTION_ID, 'DECLINED', now),
    ]);
    expect([...results].sort()).toEqual([false, true]);
    expect(
      (await prisma.transaction.findUniqueOrThrow({ where: { id: TRANSACTION_ID } })).status,
    ).toBe('DECLINED');
  });

  it('rejects quantity = 6 through the CHECK constraint', async () => {
    await expect(insertTransaction({ quantity: 6 })).rejects.toThrow();
  });

  it('rejects installments = 37 through the CHECK constraint', async () => {
    await expect(insertTransaction({ installments: 37 })).rejects.toThrow();
  });

  describe('unit of work', () => {
    const uow = new PrismaUnitOfWork(prisma, {
      products: createPrismaProductRepository,
      stock: createPrismaStockRepository,
      customers: createPrismaCustomerRepository,
      transactions: createPrismaTransactionRepository,
      deliveries: createPrismaDeliveryRepository,
    });
    const stockOf = async (): Promise<number> =>
      (await prisma.product.findUniqueOrThrow({ where: { id: PRODUCT_ID } })).stock;

    it('rolls back the stock when the work returns err', async () => {
      const result = await uow.run(async (repos) => {
        await repos.stock.reserve(PRODUCT_ID, 1);
        return err(productNotFound(PRODUCT_ID));
      });
      expect(result.ok).toBe(false);
      expect(await stockOf()).toBe(1);
    });

    it('commits when the work returns ok and reads products inside the transaction', async () => {
      const result = await uow.run(async (repos) => {
        await repos.stock.reserve(PRODUCT_ID, 1);
        return ok((await repos.products.findById(PRODUCT_ID))?.stock);
      });
      expect(result).toEqual(ok(0));
      expect(await stockOf()).toBe(0);
    });
  });
});
