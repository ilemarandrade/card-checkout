import { ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';

import { AllExceptionsFilter } from './errors/all-exceptions.filter';
import { RequestLogInterceptor } from './logging/request-log.interceptor';
import { EnvelopeInterceptor } from './response/envelope.interceptor';
import { traceIdMiddleware } from './response/trace-id.middleware';
import { setupSwagger } from './swagger/swagger';
import { validationExceptionFactory } from './validation';
import { AppConfig } from '../../infrastructure/config/env';

/** HTTP setup shared by `main.ts` and the tests. */
export function configureHttpApp(app: NestExpressApplication, config: AppConfig): void {
  app.setGlobalPrefix('api');
  app.set('trust proxy', config.trustProxyHops);
  app.use(traceIdMiddleware);
  app.use(helmet());
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (error: Error | null, allow?: string | false) => void,
    ) => callback(null, origin === config.corsOrigin ? origin : false),
    allowedHeaders: ['Content-Type', 'Accept', 'X-Trace-Id', 'Idempotency-Key'],
    exposedHeaders: ['X-Trace-Id', 'Retry-After'],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: validationExceptionFactory,
    }),
  );
  app.useGlobalInterceptors(
    new RequestLogInterceptor(),
    new EnvelopeInterceptor(app.get(Reflector)),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  setupSwagger(app);
}
