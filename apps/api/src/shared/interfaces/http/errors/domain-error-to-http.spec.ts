import { statusFor, toHttpError } from './domain-error-to-http';
import {
  paymentProviderUnavailable,
  paymentRejected,
  productNotFound,
  validationError,
} from '../../../domain/domain-error';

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

  it('maps PAYMENT_REJECTED to 422 and PAYMENT_PROVIDER_UNAVAILABLE to 502', () => {
    expect(statusFor('PAYMENT_REJECTED')).toBe(422);
    expect(statusFor('PAYMENT_PROVIDER_UNAVAILABLE')).toBe(502);
    const rejected = toHttpError(paymentRejected({ transactionId: 't' }));
    expect(rejected.message).toBe('El proveedor de pagos rechazó la tarjeta o los términos.');
    expect(rejected.details).toBeUndefined();
    const unavailable = toHttpError(paymentProviderUnavailable());
    expect(unavailable.message).toBe(
      'El proveedor de pagos no respondió. Estamos verificando tu pago.',
    );
  });

  it('exposes statusFor', () => {
    expect(statusFor('VALIDATION')).toBe(400);
    expect(statusFor('PRODUCT_NOT_FOUND')).toBe(404);
  });
});
