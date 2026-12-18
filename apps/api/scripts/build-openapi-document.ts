import { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';

import { AppModule } from '../src/app.module';
import { CUSTOMER_REPOSITORY } from '../src/customer/domain/customer-repository';
import { DELIVERY_REPOSITORY } from '../src/delivery/domain/delivery-repository';
import { PAYMENT_GATEWAY } from '../src/payment/domain/payment-gateway';
import { PRODUCT_REPOSITORY } from '../src/product/domain/product-repository';
import { parseEnv } from '../src/shared/infrastructure/config/env';
import { PrismaService } from '../src/shared/infrastructure/persistence/prisma.service';
import { configureHttpApp } from '../src/shared/interfaces/http/configure-http-app';
import { buildSwaggerConfig } from '../src/shared/interfaces/http/swagger/swagger';
import { TRANSACTION_REPOSITORY } from '../src/transaction/domain/transaction-repository';
import { UNIT_OF_WORK } from '../src/transaction/domain/unit-of-work';
import { InMemoryCustomerRepository } from '../test/fakes/in-memory-customer.repository';
import { InMemoryDeliveryRepository } from '../test/fakes/in-memory-delivery.repository';
import { InMemoryPaymentGateway } from '../test/fakes/in-memory-payment-gateway';
import { InMemoryProductRepository } from '../test/fakes/in-memory-product.repository';
import { InMemoryStockRepository } from '../test/fakes/in-memory-stock.repository';
import { InMemoryTransactionRepository } from '../test/fakes/in-memory-transaction.repository';
import { InMemoryUnitOfWork } from '../test/fakes/in-memory-unit-of-work';
import { SequentialIdGenerator } from '../test/fakes/sequential-id-generator';

export interface OpenApiDocument {
  paths: Record<string, Record<string, unknown>>;
  components: { schemas: Record<string, unknown> };
}

/** Placeholder values: the document never depends on real credentials, a database or the network. */
const PLACEHOLDER_ENV: NodeJS.ProcessEnv = {
  DATABASE_URL: 'postgres://u:p@localhost:5432/db',
  CORS_ORIGIN: 'http://localhost:5173',
  PAYMENT_PROVIDER_API_URL: 'https://provider.example.test',
  PAYMENT_PROVIDER_PUBLIC_KEY: 'pub_placeholder',
  PAYMENT_PROVIDER_PRIVATE_KEY: 'prv_placeholder',
  PAYMENT_PROVIDER_INTEGRITY_SECRET: 'integrity_placeholder',
};

/** Builds the real AppModule with in-memory ports and a stubbed Prisma, and returns its OpenAPI document. */
export async function buildOpenApiDocument(): Promise<OpenApiDocument> {
  const products = new InMemoryProductRepository([]);
  const ids = new SequentialIdGenerator();
  const repos = {
    products,
    stock: new InMemoryStockRepository(products),
    customers: new InMemoryCustomerRepository(ids),
    transactions: new InMemoryTransactionRepository(),
    deliveries: new InMemoryDeliveryRepository(),
  };
  const originalEnv = process.env;
  process.env = { ...originalEnv, ...PLACEHOLDER_ENV };
  let app: NestExpressApplication | undefined;
  try {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({ $connect: () => Promise.resolve(), $disconnect: () => Promise.resolve() })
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
    return SwaggerModule.createDocument(app, buildSwaggerConfig()) as unknown as OpenApiDocument;
  } finally {
    await app?.close();
    process.env = originalEnv;
  }
}
