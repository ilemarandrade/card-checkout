import type { PaymentStatus } from '../domain/payment-gateway';

const KNOWN: readonly PaymentStatus[] = ['PENDING', 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR'];

/** Provider status to our PaymentStatus; anything unknown becomes ERROR. */
export function mapProviderStatus(status: unknown): PaymentStatus {
  return KNOWN.find((known) => known === status) ?? 'ERROR';
}
