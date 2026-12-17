import { Test } from '@nestjs/testing';

import { PrismaService } from '../../src/shared/infrastructure/persistence/prisma.service';
import { CreateTransaction } from '../../src/transaction/application/create-transaction.use-case';
import { GetTransactionStatus } from '../../src/transaction/application/get-transaction-status.use-case';
import { TransactionModule } from '../../src/transaction/transaction.module';

const ENV = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  CORS_ORIGIN: 'http://localhost:5173',
  PAYMENT_PROVIDER_API_URL: 'https://provider.test/v1',
  PAYMENT_PROVIDER_PUBLIC_KEY: 'pub',
  PAYMENT_PROVIDER_PRIVATE_KEY: 'prv',
  PAYMENT_PROVIDER_INTEGRITY_SECRET: 'sec',
};

describe('TransactionModule', () => {
  const original = { ...process.env };

  beforeAll(() => {
    Object.assign(process.env, ENV);
  });

  afterAll(() => {
    process.env = original;
  });

  it('wires CreateTransaction from the ports of the other features and exports it', async () => {
    const moduleRef = await Test.createTestingModule({ imports: [TransactionModule] })
      .overrideProvider(PrismaService)
      .useValue({ $connect: jest.fn(), $disconnect: jest.fn() })
      .compile();
    expect(moduleRef.get(CreateTransaction, { strict: false })).toBeInstanceOf(CreateTransaction);
    expect(moduleRef.get(GetTransactionStatus, { strict: false })).toBeInstanceOf(
      GetTransactionStatus,
    );
    const exported = Reflect.getMetadata('exports', TransactionModule) as unknown[];
    expect(exported).toContain(CreateTransaction);
    expect(exported).toContain(GetTransactionStatus);
  });
});
