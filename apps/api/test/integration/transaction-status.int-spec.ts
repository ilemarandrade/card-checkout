import { PrismaClient } from '@prisma/client';

import { createPrismaCustomerRepository } from '../../src/customer/infrastructure/prisma-customer.repository';
import { createPrismaDeliveryRepository } from '../../src/delivery/infrastructure/prisma-delivery.repository';
import { createPrismaProductRepository } from '../../src/product/infrastructure/prisma-product.repository';
import { applyFinalStatus } from '../../src/transaction/application/apply-final-status';
import { createPrismaStockRepository } from '../../src/transaction/infrastructure/prisma-stock.repository';
import { createPrismaTransactionRepository } from '../../src/transaction/infrastructure/prisma-transaction.repository';
import { PrismaUnitOfWork } from '../../src/transaction/infrastructure/prisma-unit-of-work';

const PRODUCT_ID = '0f8b6d4e-1a2b-4c3d-8e9f-000000000001';
const CUSTOMER_ID = '0f8b6d4e-1a2b-4c3d-8e9f-000000000002';
const TRANSACTION_ID = '0f8b6d4e-1a2b-4c3d-8e9f-000000000003';
const DELIVERY_ID = '0f8b6d4e-1a2b-4c3d-8e9f-000000000004';

describe('applyFinalStatus (real database)', () => {
  const prisma = new PrismaClient();
  const uow = new PrismaUnitOfWork(prisma, {
    products: createPrismaProductRepository,
    stock: createPrismaStockRepository,
    customers: createPrismaCustomerRepository,
    transactions: createPrismaTransactionRepository,
    deliveries: createPrismaDeliveryRepository,
  });
  const stockOf = async (): Promise<number> =>
    (await prisma.product.findUniqueOrThrow({ where: { id: PRODUCT_ID } })).stock;
  const deliveryStatus = async (): Promise<string> =>
    (await prisma.delivery.findUniqueOrThrow({ where: { id: DELIVERY_ID } })).status;

  beforeAll(async () => {
    await prisma.$connect();
  });

  beforeEach(async () => {
    await prisma.delivery.deleteMany();
    await prisma.transaction.deleteMany();
    await prisma.customer.deleteMany();
    await prisma.product.deleteMany();
    // Stock 1 after the sale of 2 units: the units still held by the pending transaction are 2.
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
    await prisma.transaction.create({
      data: {
        id: TRANSACTION_ID,
        reference: 'ref-1',
        productId: PRODUCT_ID,
        customerId: CUSTOMER_ID,
        quantity: 2,
        productAmountInCents: 2000,
        baseFeeInCents: 300000,
        deliveryFeeInCents: 1000000,
        totalInCents: 1302000,
        installments: 1,
        cardBrand: 'VISA',
        cardLast4: '4242',
        idempotencyKey: 'key-1',
        requestHash: 'hash',
      },
    });
    await prisma.delivery.create({
      data: {
        id: DELIVERY_ID,
        transactionId: TRANSACTION_ID,
        customerId: CUSTOMER_ID,
        addressLine: 'Calle 1 # 2-3',
        city: 'Bogotá',
        region: 'Cundinamarca',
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

  it('two concurrent DECLINED restore the stock exactly once and cancel the delivery', async () => {
    const now = new Date();
    const results = await Promise.all([
      applyFinalStatus(uow, TRANSACTION_ID, 'DECLINED', now),
      applyFinalStatus(uow, TRANSACTION_ID, 'DECLINED', now),
    ]);
    expect(results.every((r) => r.ok)).toBe(true);
    expect(await stockOf()).toBe(3);
    expect(await deliveryStatus()).toBe('CANCELLED');
  });

  it('DECLINED twice in a row restores the stock once', async () => {
    await applyFinalStatus(uow, TRANSACTION_ID, 'DECLINED', new Date());
    await applyFinalStatus(uow, TRANSACTION_ID, 'DECLINED', new Date());
    expect(await stockOf()).toBe(3);
  });

  it('APPROVED assigns the delivery and leaves the stock unchanged', async () => {
    const result = await applyFinalStatus(uow, TRANSACTION_ID, 'APPROVED', new Date());
    expect(result.ok && result.value.deliveryId).toBe(DELIVERY_ID);
    expect(await stockOf()).toBe(1);
    expect(await deliveryStatus()).toBe('ASSIGNED');
  });
});
