import { toHttpError } from './domain-error-to-http';
import { HttpError } from './http-error';
import { DomainError } from '../../../domain/errors/domain-error';
import { Result } from '../../../domain/shared/result';

/** Returns the value of an ok result or throws the HTTP error for the domain error. */
export function unwrapOrThrow<T>(result: Result<T, DomainError>): T {
  if (result.ok) return result.value;
  throw toHttpError(result.error) satisfies HttpError;
}
