import { Provider, Type } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

import { AppConfig } from '../../src/shared/infrastructure/config/env';
import { configureHttpApp } from '../../src/shared/interfaces/http/configure-http-app';
import { HealthController } from '../../src/shared/interfaces/http/health.controller';
import { JsonLogger } from '../../src/shared/interfaces/http/logging/json-logger';

export const TEST_CORS_ORIGIN = 'http://localhost:5173';

export const testConfig: AppConfig = {
  port: 0,
  databaseUrl: 'postgres://u:p@localhost:5432/db',
  corsOrigin: TEST_CORS_ORIGIN,
  trustProxyHops: 1,
  baseFeeInCents: 300000,
  deliveryFeeInCents: 1000000,
  paymentProvider: {
    apiUrl: 'https://provider.example.test',
    publicKey: 'pub_test',
    privateKey: 'prv_test',
    integritySecret: 'integrity_test',
    timeoutMs: 1000,
  },
};

export interface CreateTestAppOptions {
  controllers?: Type<unknown>[];
  providers?: Provider[];
  config?: Partial<AppConfig>;
}

/** Builds a Nest app with the shared HTTP base, the health controller and the global rate limit. */
export async function createTestApp(
  options: CreateTestAppOptions = {},
): Promise<NestExpressApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }])],
    controllers: [HealthController, ...(options.controllers ?? [])],
    providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }, ...(options.providers ?? [])],
  }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({
    logger: false,
  });
  configureHttpApp(app, { ...testConfig, ...options.config });
  await app.init();
  app.useLogger(new JsonLogger());
  return app;
}
