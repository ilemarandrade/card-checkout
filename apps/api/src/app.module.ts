import { Module } from '@nestjs/common';

import { APP_CONFIG, parseEnv } from './infrastructure/config/env';
import { HealthController } from './interfaces/http/health.controller';

@Module({
  controllers: [HealthController],
  providers: [{ provide: APP_CONFIG, useFactory: () => parseEnv(process.env) }],
})
export class AppModule {}
