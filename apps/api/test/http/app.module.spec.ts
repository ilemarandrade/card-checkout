import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { AppModule } from '../../src/app.module';
import { PAYMENT_GATEWAY } from '../../src/payment/domain/payment-gateway';
import { PRODUCT_REPOSITORY } from '../../src/product/domain/product-repository';
import { parseEnv } from '../../src/shared/infrastructure/config/env';
import { PrismaService } from '../../src/shared/infrastructure/persistence/prisma.service';
import { configureHttpApp } from '../../src/shared/interfaces/http/configure-http-app';
import { InMemoryPaymentGateway } from '../fakes/in-memory-payment-gateway';
import { InMemoryProductRepository } from '../fakes/in-memory-product.repository';
import { makeProduct } from '../fakes/product-fixtures';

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
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({ $connect: jest.fn(), $disconnect: jest.fn() })
      .overrideProvider(PRODUCT_REPOSITORY)
      .useValue(new InMemoryProductRepository([makeProduct(1), makeProduct(2)]))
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

  it('serves the checkout config through the feature module', async () => {
    const response = await request(app.getHttpServer()).get('/api/checkout/config').expect(200);
    expect(response.body.data.currency).toBe('COP');
  });

  it('serves the health check from the app module', async () => {
    await request(app.getHttpServer()).get('/api/health').expect(200);
  });
});
