import { HttpError } from './http-error';
import { unwrapOrThrow } from './result-to-http';
import { productNotFound } from '../../../domain/errors/domain-error';
import { err, ok } from '../../../domain/shared/result';

describe('unwrapOrThrow', () => {
  it('returns the value of an ok result', () => {
    expect(unwrapOrThrow(ok(5))).toBe(5);
  });

  it('throws an HttpError for an err result', () => {
    expect(() => unwrapOrThrow(err(productNotFound('x')))).toThrow(HttpError);
  });
});
