/** Isolated so Jest can mock it (idempotency keys must be predictable in tests). */
export function newUuid(): string {
  return crypto.randomUUID();
}
