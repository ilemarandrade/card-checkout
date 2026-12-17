import { type DomainError, validationError } from './domain-error';
import { type Result, err, ok } from './result';

export class Money {
  private constructor(readonly cents: number) {}

  static ofCents(cents: number): Result<Money, DomainError> {
    if (!Number.isInteger(cents) || cents < 0) {
      return err(validationError('Money must be a non-negative integer of cents', { cents }));
    }
    return ok(new Money(cents));
  }
}
