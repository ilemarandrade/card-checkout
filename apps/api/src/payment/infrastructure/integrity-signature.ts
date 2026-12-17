import { createHash } from 'node:crypto';

/** Integrity signature the provider requires on every transaction. */
export function integritySignature(
  reference: string,
  amountInCents: number,
  currency: 'COP',
  secret: string,
): string {
  return createHash('sha256')
    .update(`${reference}${amountInCents}${currency}${secret}`)
    .digest('hex');
}
