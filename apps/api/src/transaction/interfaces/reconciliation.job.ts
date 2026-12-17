import { randomUUID } from 'node:crypto';

import { Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';

import type { Clock } from '../../shared/domain/clock';
import { requestContext } from '../../shared/infrastructure/observability/request-context';
import type { ReconcilePendingTransactions } from '../application/reconcile-pending-transactions.use-case';

const JOB = 'reconciliation';

/**
 * Every 5 minutes resolves abandoned PENDING transactions. Each run opens its own traceId context
 * (docs/api/conventions.md §7) and logs counters only (no PII). A tick that finds the previous
 * run still going skips itself, so runs never overlap within this process.
 */
export class ReconciliationJob {
  private readonly logger = new Logger(ReconciliationJob.name);
  private running = false;

  constructor(
    private readonly reconcile: ReconcilePendingTransactions,
    private readonly clock: Clock,
  ) {}

  @Cron('*/5 * * * *')
  async run(): Promise<void> {
    await requestContext.run(randomUUID(), async () => {
      if (this.running) {
        this.logger.warn({
          event: 'reconciliation_skipped',
          job: JOB,
          message: 'reconciliation skipped: previous run still in progress',
        });
        return;
      }
      this.running = true;
      try {
        const result = await this.reconcile.execute(this.clock.now());
        if (result.ok) {
          this.logger.log({
            event: 'reconciliation',
            job: JOB,
            message: 'reconciliation completed',
            ...result.value,
          });
        }
      } catch (error) {
        this.logger.error({
          event: 'reconciliation_failed',
          job: JOB,
          message: `reconciliation failed: ${error instanceof Error ? error.message : 'unknown error'}`,
        });
      } finally {
        this.running = false;
      }
    });
  }
}
