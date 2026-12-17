import { Module } from '@nestjs/common';

import { APP_CONFIG, parseEnv } from './env';

@Module({
  providers: [{ provide: APP_CONFIG, useFactory: () => parseEnv(process.env) }],
  exports: [APP_CONFIG],
})
export class ConfigModule {}
