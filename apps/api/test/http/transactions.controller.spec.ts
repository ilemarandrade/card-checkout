import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import { createTestApp } from './create-test-app';
import { paymentProviderUnavailable, paymentRejected } from '../../src/shared/domain/domain-error';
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

const KEY = '3f2b8c1e-5d4a-4b6c-9e7f-0a1b2c3d4e5f';
const OTHER_KEY = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
const ENVELOPE_KEYS = ['status', 'meta', 'code', 'message', 'data'];
const PRODUCT = makeProduct(1);
const SCARCE = makeProduct(2, { stock: 1 });
const MISSING_PRODUCT = '99999999-9999-4999-8999-999999999999';

function body(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    productId: PRODUCT.id,
    quantity: 2,
    customer: { fullName: 'Ana Pérez', email: 'ana@example.com', phone: '3001234567' },
    delivery: { addressLine: 'Calle 1 # 2-3', city: 'Bogotá', region: 'Cundinamarca' },
    payment: {
      cardToken: 'tok_secret_1',
      cardBrand: 'VISA',
      cardLast4: '4242',
      installments: 3,
      acceptanceToken: 'acc',
      personalDataAuthToken: 'pda',
    },
    ...overrides,
  };
}

describe('TransactionsController', () => {
  let app: NestExpressApplication;
  let gateway: InMemoryPaymentGateway;

  beforeEach(async () => {
    const products = new InMemoryProductRepository([PRODUCT, SCARCE]);
    const ids = new SequentialIdGenerator();
    const repos = {
      products,
      stock: new InMemoryStockRepository(products),
      customers: new InMemoryCustomerRepository(ids),
      transactions: new InMemoryTransactionRepository(),
      deliveries: new InMemoryDeliveryRepository(),
    };
    gateway = new InMemoryPaymentGateway();
    const useCase = new CreateTransaction({
      uow: new InMemoryUnitOfWork(repos),
      products: repos.products,
      transactions: repos.transactions,
      deliveries: repos.deliveries,
      gateway,
      clock: new FixedClock(new Date('2026-12-17T10:00:00.000Z')),
      ids,
      baseFeeInCents: 300000,
      deliveryFeeInCents: 1000000,
    });
    app = await createTestApp({
      controllers: [TransactionsController],
      providers: [
        { provide: CreateTransaction, useValue: useCase },
        { provide: GetTransactionStatus, useValue: {} },
      ],
    });
  });

  afterEach(async () => {
    await app.close();
  });

  const post = (payload: unknown, key: string | null = KEY) => {
    const req = request(app.getHttpServer()).post('/api/transactions');
    return (key === null ? req : req.set('Idempotency-Key', key)).send(payload as object);
  };

  describe('creation', () => {
    it('creates a PENDING transaction and answers 201 CREATED', async () => {
      const res = await post(body()).expect(201);
      expect(Object.keys(res.body)).toEqual(ENVELOPE_KEYS);
      expect(res.body.code).toBe('CREATED');
      expect(res.body.message).toBe('Transacción creada.');
      expect(res.body.data.status).toBe('PENDING');
      expect(res.body.data.amounts).toEqual({
        productInCents: 2000000,
        baseFeeInCents: 300000,
        deliveryFeeInCents: 1000000,
        totalInCents: 3300000,
      });
      expect(res.body.data.deliveryId).toEqual(expect.any(String));
      expect(JSON.stringify(res.body)).not.toContain('tok_secret_1');
    });

    it('answers 200 with the same transaction on an idempotent replay', async () => {
      const first = await post(body()).expect(201);
      const second = await post(body()).expect(200);
      expect(second.body.code).toBe('OK');
      expect(second.body.data.id).toBe(first.body.data.id);
      expect(gateway.callsTo('createCardPayment')).toHaveLength(1);
    });

    it('accepts an optional card holder and trims names and phone spaces', async () => {
      const payload = body({
        customer: { fullName: '  Ana Pérez  ', email: 'ana@example.com', phone: ' 300 123 4567 ' },
        payment: { ...(body().payment as object), cardHolder: 'ANA PEREZ' },
      });
      await post(payload).expect(201);
    });
  });

  describe('validation', () => {
    it.each([
      ['missing', null],
      ['not a uuid', 'abc'],
      ['uuid v1', 'c232ab00-9414-11ec-b3c8-9f6bdeced846'],
    ])('rejects an Idempotency-Key that is %s', async (_name, key) => {
      const res = await post(body(), key).expect(400);
      expect(res.body.code).toBe('VALIDATION');
      expect(res.body.data.errors[0].field).toBe('Idempotency-Key');
      expect(res.body.data.errors[0].message).toBe(
        'Idempotency-Key es obligatorio y debe ser un UUID v4',
      );
    });

    it.each(['cardNumber', 'cvc'])('rejects the extra field %s', async (field) => {
      const res = await post(body({ [field]: '4242424242424242' })).expect(400);
      expect(res.body.code).toBe('VALIDATION');
      expect(res.body.data.errors[0]).toEqual({
        field,
        message: `${field} no está permitido`,
      });
      expect(gateway.calls).toHaveLength(0);
    });

    it('rejects card data nested in payment', async () => {
      const payment = { ...(body().payment as object), cardNumber: '4242424242424242' };
      const res = await post(body({ payment })).expect(400);
      expect(res.body.data.errors[0].field).toBe('payment.cardNumber');
    });

    it.each([
      ['quantity', { quantity: 0 }, 'quantity'],
      ['quantity above five', { quantity: 6 }, 'quantity'],
      ['product id', { productId: 'nope' }, 'productId'],
      [
        'email',
        { customer: { fullName: 'Ana Pérez', email: 'ana', phone: '3001234567' } },
        'customer.email',
      ],
      [
        'phone',
        { customer: { fullName: 'Ana Pérez', email: 'ana@example.com', phone: '2001234567' } },
        'customer.phone',
      ],
      [
        'full name',
        { customer: { fullName: 'A', email: 'ana@example.com', phone: '3001234567' } },
        'customer.fullName',
      ],
      [
        'city',
        { delivery: { addressLine: 'Calle 1 # 2-3', city: ' ', region: 'Cundinamarca' } },
        'delivery.city',
      ],
      ['missing customer', { customer: undefined }, 'customer'],
      [
        'card brand',
        { payment: { ...(body().payment as object), cardBrand: 'AMEX' } },
        'payment.cardBrand',
      ],
      [
        'card last4',
        { payment: { ...(body().payment as object), cardLast4: '42' } },
        'payment.cardLast4',
      ],
      [
        'installments',
        { payment: { ...(body().payment as object), installments: 37 } },
        'payment.installments',
      ],
      [
        'card holder',
        { payment: { ...(body().payment as object), cardHolder: 'A' } },
        'payment.cardHolder',
      ],
    ])('rejects an invalid %s with the field in the error', async (_name, overrides, field) => {
      const res = await post(body(overrides)).expect(400);
      expect(res.body.code).toBe('VALIDATION');
      expect(res.body.data.errors.map((e: { field: string }) => e.field)).toContain(field);
      expect(res.body.data.errors[0].message).not.toMatch(/must|should/i);
    });
  });

  describe('domain errors', () => {
    it('answers 404 PRODUCT_NOT_FOUND', async () => {
      const res = await post(body({ productId: MISSING_PRODUCT })).expect(404);
      expect(res.body.code).toBe('PRODUCT_NOT_FOUND');
      expect(res.body.data).toBeNull();
    });

    it('answers 409 OUT_OF_STOCK with the available units', async () => {
      const res = await post(body({ productId: SCARCE.id, quantity: 2 })).expect(409);
      expect(res.body.code).toBe('OUT_OF_STOCK');
      expect(res.body.data).toEqual({ available: 1 });
    });

    it('answers 409 IDEMPOTENCY_CONFLICT when the key is reused with another body', async () => {
      await post(body()).expect(201);
      const res = await post(body({ quantity: 3 })).expect(409);
      expect(res.body.code).toBe('IDEMPOTENCY_CONFLICT');
      expect(res.body.data).toBeNull();
    });

    it('answers 422 with the transaction id and no provider internals', async () => {
      gateway.failNextWith(
        paymentRejected({ providerError: 'invalid card tok_secret_1', cardToken: 'tok_secret_1' }),
      );
      const res = await post(body()).expect(422);
      expect(res.body.code).toBe('PAYMENT_REJECTED');
      expect(Object.keys(res.body.data)).toEqual(['transactionId']);
      expect(JSON.stringify(res.body)).not.toMatch(/tok_secret_1|providerError|cardToken/);
    });

    it('answers 502 with the transaction id and no provider internals', async () => {
      gateway.failNextWith(paymentProviderUnavailable({ reason: 'TIMEOUT' }));
      const res = await post(body()).expect(502);
      expect(res.body.code).toBe('PAYMENT_PROVIDER_UNAVAILABLE');
      expect(Object.keys(res.body.data)).toEqual(['transactionId']);
      expect(JSON.stringify(res.body)).not.toMatch(/TIMEOUT|reason/);
    });
  });

  describe('rate limit', () => {
    it('answers 429 with Retry-After on the 11th POST in a minute', async () => {
      for (let i = 0; i < 10; i += 1) await post(body(), KEY).expect((r) => r.status < 429);
      const res = await post(body(), OTHER_KEY).expect(429);
      expect(res.body.code).toBe('RATE_LIMITED');
      expect(res.headers['retry-after']).toBeDefined();
    });
  });

  describe('swagger', () => {
    it('documents every response of Transactions_create with examples and the key header', async () => {
      const res = await request(app.getHttpServer()).get('/api/docs-json').expect(200);
      const op = res.body.paths['/api/transactions'].post;
      expect(op.operationId).toBe('Transactions_create');
      expect(op.tags).toContain('Transactions');
      for (const status of ['201', '200', '400', '404', '409', '422', '429', '500', '502']) {
        const content = op.responses[status].content['application/json'];
        expect(Object.keys(content.examples).length).toBeGreaterThan(0);
      }
      expect(Object.keys(op.responses['400'].content['application/json'].examples)).toHaveLength(4);
      expect(Object.keys(op.responses['409'].content['application/json'].examples)).toHaveLength(2);
      expect(Object.keys(op.responses['502'].content['application/json'].examples)).toHaveLength(2);
      const header = op.parameters.find((p: { name: string }) => p.name === 'Idempotency-Key');
      expect(header).toMatchObject({ in: 'header', required: true });
      expect(op.responses['429'].headers['Retry-After']).toBeDefined();
    });

    it('describes the flow, the states and that the card never reaches the API', async () => {
      const res = await request(app.getHttpServer()).get('/api/docs-json').expect(200);
      expect(res.body.info.description).toContain(
        'La API nunca recibe el número de tarjeta ni el CVC',
      );
      expect(res.body.info.description).toContain('PENDING → APPROVED|DECLINED|VOIDED|ERROR');
      expect(res.body.tags.map((t: { name: string }) => t.name)).toContain('Transactions');
    });
  });
});
