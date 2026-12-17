import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import { createTestApp } from './create-test-app';
import { CreateTransaction } from '../../src/transaction/application/create-transaction.use-case';
import { GetTransactionStatus } from '../../src/transaction/application/get-transaction-status.use-case';
import { TransactionsController } from '../../src/transaction/interfaces/transactions.controller';
import { FixedClock } from '../fakes/fixed-clock';
import { InMemoryCustomerRepository } from '../fakes/in-memory-customer.repository';
import { InMemoryDeliveryRepository } from '../fakes/in-memory-delivery.repository';
import { InMemoryPaymentGateway } from '../fakes/in-memory-payment-gateway';
import { InMemoryProductRepository } from '../fakes/in-memory-product.repository';
import { InMemoryStockRepository } from '../fakes/in-memory-stock.repository';
import { InMemoryTransactionRepository } from '../fakes/in-memory-transaction.repository';
import { InMemoryUnitOfWork } from '../fakes/in-memory-unit-of-work';
import { makeProduct } from '../fakes/product-fixtures';
import { SequentialIdGenerator } from '../fakes/sequential-id-generator';

const ENVELOPE_KEYS = ['status', 'meta', 'code', 'message', 'data'];
const PRODUCT = makeProduct(1);
const MISSING_ID = '99999999-9999-4999-8999-999999999999';
const KEY = '3f2b8c1e-5d4a-4b6c-9e7f-0a1b2c3d4e5f';

describe('GET /api/transactions/:id', () => {
  let app: NestExpressApplication;
  let gateway: InMemoryPaymentGateway;
  let create: CreateTransaction;

  beforeEach(async () => {
    const products = new InMemoryProductRepository([PRODUCT]);
    const ids = new SequentialIdGenerator();
    const repos = {
      products,
      stock: new InMemoryStockRepository(products),
      customers: new InMemoryCustomerRepository(ids),
      transactions: new InMemoryTransactionRepository(),
      deliveries: new InMemoryDeliveryRepository(),
    };
    gateway = new InMemoryPaymentGateway();
    const clock = new FixedClock(new Date('2026-12-17T10:00:00.000Z'));
    const uow = new InMemoryUnitOfWork(repos);
    create = new CreateTransaction({
      uow,
      products: repos.products,
      transactions: repos.transactions,
      deliveries: repos.deliveries,
      gateway,
      clock,
      ids,
      baseFeeInCents: 300000,
      deliveryFeeInCents: 1000000,
    });
    const status = new GetTransactionStatus({
      uow,
      transactions: repos.transactions,
      deliveries: repos.deliveries,
      gateway,
      clock,
    });
    app = await createTestApp({
      controllers: [TransactionsController],
      providers: [
        { provide: CreateTransaction, useValue: create },
        { provide: GetTransactionStatus, useValue: status },
      ],
    });
  });

  afterEach(async () => {
    await app.close();
  });

  async function seed(): Promise<string> {
    const created = await create.execute({
      idempotencyKey: KEY,
      productId: PRODUCT.id,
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
    });
    if (!created.ok) throw new Error('invalid fixture');
    return created.value.transaction.id;
  }

  it('returns the PENDING transaction in the envelope', async () => {
    const id = await seed();
    const res = await request(app.getHttpServer()).get(`/api/transactions/${id}`).expect(200);
    expect(Object.keys(res.body)).toEqual(ENVELOPE_KEYS);
    expect(res.body.code).toBe('OK');
    expect(res.body.data).toMatchObject({ id, status: 'PENDING' });
  });

  it('syncs with the provider and returns APPROVED', async () => {
    const id = await seed();
    gateway.paymentResponse = {
      ok: true,
      value: { providerTransactionId: 'provider-tx-1', status: 'APPROVED' },
    };
    const res = await request(app.getHttpServer()).get(`/api/transactions/${id}`).expect(200);
    expect(res.body.data.status).toBe('APPROVED');
  });

  it('answers 404 TRANSACTION_NOT_FOUND', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/transactions/${MISSING_ID}`)
      .expect(404);
    expect(res.body.code).toBe('TRANSACTION_NOT_FOUND');
    expect(res.body.data).toEqual({ transactionId: MISSING_ID });
  });

  it('answers 400 VALIDATION for an id that is not a UUID', async () => {
    const res = await request(app.getHttpServer()).get('/api/transactions/not-a-uuid').expect(400);
    expect(res.body.code).toBe('VALIDATION');
    expect(res.body.data.errors[0].field).toBe('id');
  });

  it('documents Transactions_get with an example per response', async () => {
    const res = await request(app.getHttpServer()).get('/api/docs-json').expect(200);
    const op = res.body.paths['/api/transactions/{id}'].get;
    expect(op.operationId).toBe('Transactions_get');
    for (const status of ['200', '400', '404', '429', '500']) {
      const content = op.responses[status].content['application/json'];
      expect(Object.keys(content.examples).length).toBeGreaterThan(0);
    }
    expect(Object.keys(op.responses['200'].content['application/json'].examples)).toEqual([
      'transactionApproved',
      'transactionPending',
    ]);
  });
});
