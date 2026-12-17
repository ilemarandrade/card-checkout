import type { Delivery as Row, PrismaClient } from '@prisma/client';
import { mockDeep } from 'jest-mock-extended';

import { PrismaDeliveryRepository } from './prisma-delivery.repository';

const row: Row = {
  id: 'd1',
  transactionId: 't1',
  customerId: 'c1',
  addressLine: 'Calle 1 # 2-3',
  city: 'Bogotá',
  region: 'Cundinamarca',
  status: 'PENDING',
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('PrismaDeliveryRepository', () => {
  const prisma = mockDeep<PrismaClient>();
  const repo = new PrismaDeliveryRepository(prisma);

  beforeEach(() => jest.resetAllMocks());

  it('findById and findByTransactionId map rows or return null', async () => {
    prisma.delivery.findUnique.mockResolvedValueOnce(null);
    expect(await repo.findById('x')).toBeNull();
    prisma.delivery.findUnique.mockResolvedValueOnce(row);
    expect((await repo.findById('d1'))?.city).toBe('Bogotá');
    prisma.delivery.findUnique.mockResolvedValueOnce(row);
    expect((await repo.findByTransactionId('t1'))?.id).toBe('d1');
    expect(prisma.delivery.findUnique).toHaveBeenLastCalledWith({ where: { transactionId: 't1' } });
  });

  it('save upserts and only updates the status', async () => {
    const delivery = (await (async () => {
      prisma.delivery.findUnique.mockResolvedValue({ ...row, status: 'ASSIGNED' });
      return repo.findById('d1');
    })())!;
    await repo.save(delivery);
    const arg = prisma.delivery.upsert.mock.calls[0]?.[0];
    expect(arg?.where).toEqual({ id: 'd1' });
    expect(arg?.update).toEqual({ status: 'ASSIGNED' });
    expect(arg?.create).toEqual({
      id: 'd1',
      transactionId: 't1',
      customerId: 'c1',
      addressLine: 'Calle 1 # 2-3',
      city: 'Bogotá',
      region: 'Cundinamarca',
      status: 'ASSIGNED',
    });
  });

  it('throws on a corrupt row', async () => {
    prisma.delivery.findUnique.mockResolvedValue({ ...row, city: '  ' });
    await expect(repo.findById('d1')).rejects.toThrow('Corrupt delivery row');
  });
});
