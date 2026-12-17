import type { Customer as Row, PrismaClient } from '@prisma/client';
import { mockDeep } from 'jest-mock-extended';

import { PrismaCustomerRepository } from './prisma-customer.repository';

const row: Row = {
  id: 'c1',
  fullName: 'Ana Pérez',
  email: 'ana@example.com',
  phone: '3001234567',
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('PrismaCustomerRepository', () => {
  const prisma = mockDeep<PrismaClient>();
  const repo = new PrismaCustomerRepository(prisma);

  beforeEach(() => jest.resetAllMocks());

  it('findById returns null without a row and the entity with one', async () => {
    prisma.customer.findUnique.mockResolvedValueOnce(null);
    expect(await repo.findById('x')).toBeNull();
    prisma.customer.findUnique.mockResolvedValueOnce(row);
    expect((await repo.findById('c1'))?.email).toBe('ana@example.com');
  });

  it('upsertByEmail updates name and phone and keeps the id', async () => {
    prisma.customer.upsert.mockResolvedValue(row);
    const customer = await repo.upsertByEmail({
      fullName: 'Ana Pérez',
      email: 'ana@example.com',
      phone: '3001234567',
    });
    expect(customer.id).toBe('c1');
    expect(prisma.customer.upsert).toHaveBeenCalledWith({
      where: { email: 'ana@example.com' },
      create: { fullName: 'Ana Pérez', email: 'ana@example.com', phone: '3001234567' },
      update: { fullName: 'Ana Pérez', phone: '3001234567' },
    });
  });

  it('throws on a corrupt row', async () => {
    prisma.customer.findUnique.mockResolvedValue({ ...row, phone: '12' });
    await expect(repo.findById('c1')).rejects.toThrow('Corrupt customer row');
  });
});
