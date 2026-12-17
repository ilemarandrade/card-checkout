import { randomUUID } from 'node:crypto';

import type { IdGenerator } from '../domain/id-generator';

export class CryptoIdGenerator implements IdGenerator {
  uuid(): string {
    return randomUUID();
  }
}
