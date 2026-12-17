import { Logger } from '@nestjs/common';

import { ReconciliationJob } from './reconciliation.job';
import { FixedClock } from '../../../test/fakes/fixed-clock';
import { ok } from '../../shared/domain/result';
import type { ReconcilePendingTransactions } from '../application/reconcile-pending-transactions.use-case';

const NOW = new Date('2026-12-17T12:00:00.000Z');

describe('ReconciliationJob', () => {
  afterEach(() => jest.restoreAllMocks());

  it('runs the use case with the clock time and logs the counters', async () => {
    const execute = jest.fn().mockResolvedValue(ok({ checked: 2, resolved: 1 }));
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    const job = new ReconciliationJob(
      { execute } as unknown as ReconcilePendingTransactions,
      new FixedClock(NOW),
    );

    await job.run();

    expect(execute).toHaveBeenCalledWith(NOW);
    expect(log).toHaveBeenCalledWith({ event: 'reconciliation', checked: 2, resolved: 1 });
  });

  it('logs the error and does not throw when the use case fails unexpectedly', async () => {
    const execute = jest.fn().mockRejectedValue(new Error('db down'));
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const job = new ReconciliationJob(
      { execute } as unknown as ReconcilePendingTransactions,
      new FixedClock(NOW),
    );

    await expect(job.run()).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledWith({ event: 'reconciliation_failed', message: 'db down' });
  });
});
