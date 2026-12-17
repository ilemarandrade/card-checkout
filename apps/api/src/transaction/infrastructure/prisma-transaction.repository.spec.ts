import { Prisma, type Transaction as Row, type PrismaClient } from '@prisma/client';
import { mockDeep } from 'jest-mock-extended';

import { PrismaTransactionRepository } from './prisma-transaction.repository';
import { toDomainTransaction } from './transaction.mapper';

const NOW = new Date('2026-12-17T10:00:00.000Z');

const row = (overrides: Partial<Row> = {}): Row => ({
  id: 't1',
  reference: 'ref-1',
  productId: 'p1',
  customerId: 'c1',
  quantity: 1,
  productAmountInCents: 5000000,
  baseFeeInCents: 300000,
  deliveryFeeInCents: 1000000,
  totalInCents: 6300000,
  installments: 1,
  status: 'PENDING',
  providerTransactionId: null,
  cardBrand: 'VISA',
  cardLast4: '4242',
  idempotencyKey: 'key-1',
  requestHash: 'hash-1',
  createdAt: NOW,
  updatedAt: NOW,
  ...overrides,
});

describe('PrismaTransactionRepository', () => {
  const prisma = mockDeep<PrismaClient>();
  const repo = new PrismaTransactionRepository(prisma);

  beforeEach(() => jest.resetAllMocks());

  it('findById returns null without a row', async () => {
    prisma.transaction.findUnique.mockResolvedValue(null);
    expect(await repo.findById('x')).toBeNull();
  });

  it('findById maps the row', async () => {
    prisma.transaction.findUnique.mockResolvedValue(row());
    expect((await repo.findById('t1'))?.reference).toBe('ref-1');
  });

  it('findByIdempotencyKey looks up by the unique key', async () => {
    prisma.transaction.findUnique.mockResolvedValue(row());
    expect((await repo.findByIdempotencyKey('key-1'))?.id).toBe('t1');
    expect(prisma.transaction.findUnique).toHaveBeenCalledWith({
      where: { idempotencyKey: 'key-1' },
    });
  });

  it('findByIdempotencyKey returns null without a row', async () => {
    prisma.transaction.findUnique.mockResolvedValue(null);
    expect(await repo.findByIdempotencyKey('nope')).toBeNull();
  });

  it('findPendingOlderThan filters by status and creation date', async () => {
    prisma.transaction.findMany.mockResolvedValue([row()]);
    const found = await repo.findPendingOlderThan(NOW);
    expect(found).toHaveLength(1);
    expect(prisma.transaction.findMany).toHaveBeenCalledWith({
      where: { status: 'PENDING', createdAt: { lt: NOW } },
      orderBy: { createdAt: 'asc' },
    });
  });

  it('save upserts and only updates the provider id', async () => {
    const domain = toDomainTransaction(row({ providerTransactionId: 'prov-1' }));
    await repo.save(domain);
    const arg = prisma.transaction.upsert.mock.calls[0]?.[0];
    expect(arg?.where).toEqual({ id: 't1' });
    expect(arg?.update).toEqual({ providerTransactionId: 'prov-1' });
    expect(arg?.create.reference).toBe('ref-1');
  });

  const p2002 = (target: unknown): Prisma.PrismaClientKnownRequestError =>
    new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: 'test',
      meta: { target },
    });

  it('save returns IDEMPOTENCY_KEY_TAKEN on P2002 over the key column', async () => {
    prisma.transaction.upsert.mockRejectedValue(p2002(['idempotencyKey']));
    const result = await repo.save(toDomainTransaction(row()));
    expect(!result.ok && result.error.code).toBe('IDEMPOTENCY_KEY_TAKEN');
  });

  it('save accepts a string target naming the key column', async () => {
    prisma.transaction.upsert.mockRejectedValue(p2002('idempotencyKey'));
    const result = await repo.save(toDomainTransaction(row()));
    expect(!result.ok && result.error.code).toBe('IDEMPOTENCY_KEY_TAKEN');
  });

  it('save propagates P2002 over another column', async () => {
    const other = p2002(['reference']);
    prisma.transaction.upsert.mockRejectedValue(other);
    await expect(repo.save(toDomainTransaction(row()))).rejects.toBe(other);
  });

  it('save propagates P2002 without a target', async () => {
    const other = p2002(undefined);
    prisma.transaction.upsert.mockRejectedValue(other);
    await expect(repo.save(toDomainTransaction(row()))).rejects.toBe(other);
  });

  it('save propagates any other error', async () => {
    const boom = new Error('boom');
    prisma.transaction.upsert.mockRejectedValue(boom);
    await expect(repo.save(toDomainTransaction(row()))).rejects.toBe(boom);
  });

  it('resolveIfPending is true only when one row changed', async () => {
    prisma.transaction.updateMany.mockResolvedValueOnce({ count: 1 });
    expect(await repo.resolveIfPending('t1', 'DECLINED', NOW)).toBe(true);
    expect(prisma.transaction.updateMany).toHaveBeenCalledWith({
      where: { id: 't1', status: 'PENDING' },
      data: { status: 'DECLINED', updatedAt: NOW },
    });
    prisma.transaction.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(await repo.resolveIfPending('t1', 'DECLINED', NOW)).toBe(false);
  });
});
