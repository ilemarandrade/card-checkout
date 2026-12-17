import { PrismaClient } from '@prisma/client';

import { PrismaService } from './prisma.service';
import type { AppConfig } from '../../config/env';

describe('PrismaService', () => {
  const config = { databaseUrl: 'postgresql://u:p@localhost:5432/db' } as AppConfig;

  it('connects on init and disconnects on destroy', async () => {
    const connect = jest.spyOn(PrismaClient.prototype, '$connect').mockResolvedValue();
    const disconnect = jest.spyOn(PrismaClient.prototype, '$disconnect').mockResolvedValue();
    const service = new PrismaService(config);
    await service.onModuleInit();
    await service.onModuleDestroy();
    expect(connect).toHaveBeenCalledTimes(1);
    expect(disconnect).toHaveBeenCalledTimes(1);
  });
});
