import { Logger } from '@nestjs/common';

import { ReconciliationJob } from './reconciliation.job';
import { FixedClock } from '../../../test/fakes/fixed-clock';
import { ok } from '../../shared/domain/result';
import { requestContext } from '../../shared/infrastructure/observability/request-context';
import type { ReconcilePendingTransactions } from '../application/reconcile-pending-transactions.use-case';

const NOW = new Date('2026-12-17T12:00:00.000Z');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function build(execute: jest.Mock): ReconciliationJob {
  return new ReconciliationJob(
    { execute } as unknown as ReconcilePendingTransactions,
    new FixedClock(NOW),
  );
}

describe('ReconciliationJob', () => {
  afterEach(() => jest.restoreAllMocks());

  it('runs the use case with the clock time and logs counters, job and message under a traceId', async () => {
    const execute = jest.fn().mockResolvedValue(ok({ checked: 2, resolved: 1 }));
    const traceIds: (string | undefined)[] = [];
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {
      traceIds.push(requestContext.getTraceId());
    });

    await build(execute).run();

    expect(execute).toHaveBeenCalledWith(NOW);
    expect(log).toHaveBeenCalledWith({
      event: 'reconciliation',
      job: 'reconciliation',
      message: 'reconciliation completed',
      checked: 2,
      resolved: 1,
    });
    expect(traceIds[0]).toMatch(UUID);
  });

  it('uses a different traceId on every run', async () => {
    const execute = jest.fn().mockResolvedValue(ok({ checked: 0, resolved: 0 }));
    const traceIds: (string | undefined)[] = [];
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {
      traceIds.push(requestContext.getTraceId());
    });
    const job = build(execute);

    await job.run();
    await job.run();

    expect(traceIds[0]).not.toBe(traceIds[1]);
  });

  it('logs the error with job, message and traceId, and does not throw', async () => {
    const execute = jest.fn().mockRejectedValue(new Error('db down'));
    const traceIds: (string | undefined)[] = [];
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {
      traceIds.push(requestContext.getTraceId());
    });

    await expect(build(execute).run()).resolves.toBeUndefined();

    expect(error).toHaveBeenCalledWith({
      event: 'reconciliation_failed',
      job: 'reconciliation',
      message: 'reconciliation failed: db down',
    });
    expect(traceIds[0]).toMatch(UUID);
  });

  it('skips a tick while the previous run is still going and frees the guard afterwards', async () => {
    let release: () => void = () => undefined;
    const execute = jest
      .fn()
      .mockReturnValueOnce(
        new Promise((resolve) => {
          release = () => resolve(ok({ checked: 0, resolved: 0 }));
        }),
      )
      .mockResolvedValue(ok({ checked: 0, resolved: 0 }));
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    const job = build(execute);

    const first = job.run();
    await job.run();
    expect(execute).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith({
      event: 'reconciliation_skipped',
      job: 'reconciliation',
      message: 'reconciliation skipped: previous run still in progress',
    });

    release();
    await first;
    await job.run();
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it('frees the guard when the run fails', async () => {
    const execute = jest
      .fn()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValue(ok({ checked: 0, resolved: 0 }));
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
    const job = build(execute);

    await job.run();
    await job.run();

    expect(execute).toHaveBeenCalledTimes(2);
  });
});
