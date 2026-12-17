import { ScheduleModule, SchedulerRegistry } from '@nestjs/schedule';
import { Test } from '@nestjs/testing';

import { ReconciliationJob } from './reconciliation.job';
import { FixedClock } from '../../../test/fakes/fixed-clock';
import type { ReconcilePendingTransactions } from '../application/reconcile-pending-transactions.use-case';

describe('ReconciliationJob scheduling', () => {
  it('registers the every-5-minutes cron when built by a factory provider', async () => {
    const module = await Test.createTestingModule({
      imports: [ScheduleModule.forRoot()],
      providers: [
        {
          provide: ReconciliationJob,
          useFactory: () =>
            new ReconciliationJob(
              { execute: jest.fn() } as unknown as ReconcilePendingTransactions,
              new FixedClock(new Date()),
            ),
        },
      ],
    }).compile();
    const app = module.createNestApplication();
    await app.init();

    const jobs = [...module.get(SchedulerRegistry).getCronJobs().values()];
    expect(jobs).toHaveLength(1);
    expect(String(jobs[0]?.cronTime.source)).toBe('*/5 * * * *');

    await app.close();
  });
});
