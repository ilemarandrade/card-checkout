import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { AppModule } from '../../src/app.module';
import { CUSTOMER_REPOSITORY } from '../../src/customer/domain/customer-repository';
import { DELIVERY_REPOSITORY } from '../../src/delivery/domain/delivery-repository';
import { PAYMENT_GATEWAY } from '../../src/payment/domain/payment-gateway';
import { PRODUCT_REPOSITORY } from '../../src/product/domain/product-repository';
import { parseEnv } from '../../src/shared/infrastructure/config/env';
import { PrismaService } from '../../src/shared/infrastructure/persistence/prisma.service';
import { configureHttpApp } from '../../src/shared/interfaces/http/configure-http-app';
import { TRANSACTION_REPOSITORY } from '../../src/transaction/domain/transaction-repository';
import { UNIT_OF_WORK } from '../../src/transaction/domain/unit-of-work';
import { InMemoryCustomerRepository } from '../fakes/in-memory-customer.repository';
import { InMemoryDeliveryRepository } from '../fakes/in-memory-delivery.repository';
import { InMemoryPaymentGateway } from '../fakes/in-memory-payment-gateway';
import { InMemoryProductRepository } from '../fakes/in-memory-product.repository';
import { InMemoryStockRepository } from '../fakes/in-memory-stock.repository';
import { InMemoryTransactionRepository } from '../fakes/in-memory-transaction.repository';
import { InMemoryUnitOfWork } from '../fakes/in-memory-unit-of-work';
import { makeProduct } from '../fakes/product-fixtures';
import { SequentialIdGenerator } from '../fakes/sequential-id-generator';

const env: NodeJS.ProcessEnv = {
  DATABASE_URL: 'postgres://u:p@localhost:5432/db',
  CORS_ORIGIN: 'http://localhost:5173',
  PAYMENT_PROVIDER_API_URL: 'https://provider.example.test',
  PAYMENT_PROVIDER_PUBLIC_KEY: 'pub_test',
  PAYMENT_PROVIDER_PRIVATE_KEY: 'prv_test',
  PAYMENT_PROVIDER_INTEGRITY_SECRET: 'integrity_test',
};

describe('AppModule wiring', () => {
  const original = process.env;
  let app: NestExpressApplication;

  beforeAll(async () => {
    process.env = { ...original, ...env };
    const products = new InMemoryProductRepository([makeProduct(1), makeProduct(2)]);
    const ids = new SequentialIdGenerator();
    const repos = {
      products,
      stock: new InMemoryStockRepository(products),
      customers: new InMemoryCustomerRepository(ids),
      transactions: new InMemoryTransactionRepository(),
      deliveries: new InMemoryDeliveryRepository(),
    };
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({ $connect: jest.fn(), $disconnect: jest.fn() })
      .overrideProvider(PRODUCT_REPOSITORY)
      .useValue(products)
      .overrideProvider(TRANSACTION_REPOSITORY)
      .useValue(repos.transactions)
      .overrideProvider(CUSTOMER_REPOSITORY)
      .useValue(repos.customers)
      .overrideProvider(DELIVERY_REPOSITORY)
      .useValue(repos.deliveries)
      .overrideProvider(UNIT_OF_WORK)
      .useValue(new InMemoryUnitOfWork(repos))
      .overrideProvider(PAYMENT_GATEWAY)
      .useValue(new InMemoryPaymentGateway())
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
    configureHttpApp(app, parseEnv(process.env));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    process.env = original;
  });

  it('serves the product list through the feature module', async () => {
    const response = await request(app.getHttpServer()).get('/api/products').expect(200);
    expect(response.body.data).toHaveLength(2);
  });

  async function createTransaction(
    idempotencyKey: string,
  ): Promise<{ status: number; body: { code: string; data: Record<string, string> } }> {
    const payload = {
      productId: makeProduct(1).id,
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
    return request(app.getHttpServer())
      .post('/api/transactions')
      .set('Idempotency-Key', idempotencyKey)
      .send(payload);
  }

  it('serves POST /api/transactions through the transaction module', async () => {
    const res = await createTransaction('3f2b8c1e-5d4a-4b6c-9e7f-0a1b2c3d4e5f');
    expect(res.status).toBe(201);
    expect(res.body.code).toBe('CREATED');
    expect(res.body.data.status).toBe('PENDING');
  });

  it('serves GET /api/customers/:id and /api/deliveries/:id for a transaction it creates', async () => {
    const created = await createTransaction('8a1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e');
    expect(created.status).toBe(201);
    const customer = await request(app.getHttpServer())
      .get(`/api/customers/${created.body.data.customerId}`)
      .expect(200);
    expect(customer.body.data.email).toBe('a**@example.com');
    expect(customer.body.data.phoneLast4).toBe('4567');
    const delivery = await request(app.getHttpServer())
      .get(`/api/deliveries/${created.body.data.deliveryId}`)
      .expect(200);
    expect(delivery.body.data.city).toBe('Bogotá');
  });

  it('serves the checkout config through the feature module', async () => {
    const response = await request(app.getHttpServer()).get('/api/checkout/config').expect(200);
    expect(response.body.data.currency).toBe('COP');
  });

  it('serves the health check from the app module', async () => {
    await request(app.getHttpServer()).get('/api/health').expect(200);
  });
});
