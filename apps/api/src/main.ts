import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';

import { AppModule } from './app.module';
import { APP_CONFIG, AppConfig } from './shared/infrastructure/config/env';
import { configureHttpApp } from './shared/interfaces/http/configure-http-app';
import { JsonLogger } from './shared/interfaces/http/logging/json-logger';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true });
  app.useLogger(new JsonLogger());
  const config = app.get<AppConfig>(APP_CONFIG);
  configureHttpApp(app, config);
  await app.listen(config.port, '0.0.0.0');
}

void bootstrap();
