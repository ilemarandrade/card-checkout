import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import { createTestApp } from './create-test-app';
import { GetCustomer } from '../../src/customer/application/get-customer.use-case';
import { Customer } from '../../src/customer/domain/customer';
import { CustomersController } from '../../src/customer/interfaces/customers.controller';
import { GetDelivery } from '../../src/delivery/application/get-delivery.use-case';
import { Delivery } from '../../src/delivery/domain/delivery';
import { DeliveriesController } from '../../src/delivery/interfaces/deliveries.controller';
import { InMemoryCustomerRepository } from '../fakes/in-memory-customer.repository';
import { InMemoryDeliveryRepository } from '../fakes/in-memory-delivery.repository';
import { SequentialIdGenerator } from '../fakes/sequential-id-generator';

const ENVELOPE_KEYS = ['status', 'meta', 'code', 'message', 'data'];
const CUSTOMER_ID = '7c1d9e3f-8a2b-4c5d-9e6f-1a3b5c7d9e0f';
const DELIVERY_ID = '2d4f6a8c-0e1b-4d3f-8a5c-7e9b1d3f5a7c';
const TRANSACTION_ID = '5b0f7d2a-6c1e-4f3b-9a8d-2e4c6a8b0d1f';
const MISSING_ID = '99999999-9999-4999-8999-999999999999';

describe('Customers and Deliveries controllers', () => {
  let app: NestExpressApplication;

  beforeEach(async () => {
    const customer = Customer.create({
      id: CUSTOMER_ID,
      fullName: 'Ana Pérez',
      email: 'ana@mail.com',
      phone: '3001234567',
    });
    const delivery = Delivery.create({
      id: DELIVERY_ID,
      transactionId: TRANSACTION_ID,
      customerId: CUSTOMER_ID,
      addressLine: 'Calle 1 # 2-3',
      city: 'Bogotá',
      region: 'Cundinamarca',
      status: 'PENDING',
    });
    if (!customer.ok || !delivery.ok) throw new Error('invalid fixture');
    const customers = new InMemoryCustomerRepository(new SequentialIdGenerator(), [customer.value]);
    const deliveries = new InMemoryDeliveryRepository();
    await deliveries.save(delivery.value);
    app = await createTestApp({
      controllers: [CustomersController, DeliveriesController],
      providers: [
        { provide: GetCustomer, useFactory: () => new GetCustomer(customers) },
        { provide: GetDelivery, useFactory: () => new GetDelivery(deliveries) },
      ],
    });
  });

  afterEach(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  it('gets a customer with the masked email and the last 4 digits only', async () => {
    const res = await http().get(`/api/customers/${CUSTOMER_ID}`).expect(200);
    expect(Object.keys(res.body)).toEqual(ENVELOPE_KEYS);
    expect(res.body.data).toEqual({
      id: CUSTOMER_ID,
      fullName: 'Ana Pérez',
      email: 'a**@mail.com',
      phoneLast4: '4567',
    });
    expect(JSON.stringify(res.body)).not.toContain('3001234567');
  });

  it('gets a delivery with its status', async () => {
    const res = await http().get(`/api/deliveries/${DELIVERY_ID}`).expect(200);
    expect(res.body.data).toEqual({
      id: DELIVERY_ID,
      transactionId: TRANSACTION_ID,
      addressLine: 'Calle 1 # 2-3',
      city: 'Bogotá',
      region: 'Cundinamarca',
      status: 'PENDING',
    });
  });

  it.each([
    ['customers', 'CUSTOMER_NOT_FOUND', 'El cliente no existe.'],
    ['deliveries', 'DELIVERY_NOT_FOUND', 'La entrega no existe.'],
  ])('answers 404 for a missing %s id', async (path, code, message) => {
    const res = await http().get(`/api/${path}/${MISSING_ID}`).expect(404);
    expect(res.body).toMatchObject({ status: 404, code, message, data: null });
  });

  it.each(['customers', 'deliveries'])('answers 400 for an invalid %s id', async (path) => {
    const res = await http().get(`/api/${path}/not-a-uuid`).expect(400);
    expect(res.body.code).toBe('VALIDATION');
    expect(res.body.data.errors[0].field).toBe('id');
  });

  it('documents Customers_get and Deliveries_get with an example per response and the 7 tags', async () => {
    const { body } = await http().get('/api/docs-json').expect(200);
    const ops: [string, string, string][] = [
      ['/api/customers/{id}', 'Customers_get', 'Customers'],
      ['/api/deliveries/{id}', 'Deliveries_get', 'Deliveries'],
    ];
    for (const [path, operationId, tag] of ops) {
      const op = body.paths[path].get;
      expect(op.operationId).toBe(operationId);
      expect(op.tags).toContain(tag);
      expect(Object.keys(op.responses).sort()).toEqual(['200', '400', '404', '429', '500']);
      for (const response of Object.values<{ content: Record<string, { examples?: object }> }>(
        op.responses,
      )) {
        expect(
          Object.keys(response.content['application/json']?.examples ?? {}).length,
        ).toBeGreaterThan(0);
      }
    }
    expect(body.tags.map((t: { name: string }) => t.name)).toEqual(
      expect.arrayContaining([
        'Health',
        'Products',
        'Stock',
        'Checkout',
        'Transactions',
        'Customers',
        'Deliveries',
      ]),
    );
  });
});
