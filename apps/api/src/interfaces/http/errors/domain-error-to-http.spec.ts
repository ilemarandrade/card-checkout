import { statusFor, toHttpError } from './domain-error-to-http';
import { productNotFound, validationError } from '../../../domain/errors/domain-error';

describe('domain error to http', () => {
  it('maps VALIDATION to 400 without leaking details', () => {
    const error = toHttpError(validationError('bad', { secret: 1 }));
    expect(error.getStatus()).toBe(400);
    expect(error.code).toBe('VALIDATION');
    expect(error.message).toBe('La solicitud tiene datos inválidos.');
    expect(error.details).toBeUndefined();
  });

  it('maps PRODUCT_NOT_FOUND to 404', () => {
    const error = toHttpError(productNotFound('x'));
    expect(error.getStatus()).toBe(404);
    expect(error.code).toBe('PRODUCT_NOT_FOUND');
    expect(error.message).toBe('El producto no existe.');
  });

  it('exposes statusFor', () => {
    expect(statusFor('VALIDATION')).toBe(400);
    expect(statusFor('PRODUCT_NOT_FOUND')).toBe(404);
  });
});
