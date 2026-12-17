import { Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';

import type { Clock } from '../../shared/domain/clock';
import type { ReconcilePendingTransactions } from '../application/reconcile-pending-transactions.use-case';

/** Every 5 minutes resolves abandoned PENDING transactions. Logs counters only (no PII). */
export class ReconciliationJob {
  private readonly logger = new Logger(ReconciliationJob.name);

  constructor(
    private readonly reconcile: ReconcilePendingTransactions,
    private readonly clock: Clock,
  ) {}

  @Cron('*/5 * * * *')
  async run(): Promise<void> {
    try {
      const result = await this.reconcile.execute(this.clock.now());
      if (result.ok) this.logger.log({ event: 'reconciliation', ...result.value });
    } catch (error) {
      this.logger.error({
        event: 'reconciliation_failed',
        message: error instanceof Error ? error.message : 'unknown error',
      });
    }
  }
}
