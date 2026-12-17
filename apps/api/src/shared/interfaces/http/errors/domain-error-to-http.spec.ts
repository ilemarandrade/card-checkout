import { statusFor, toHttpError } from './domain-error-to-http';
import {
  customerNotFound,
  deliveryNotFound,
  idempotencyConflict,
  idempotencyKeyTaken,
  invalidTransition,
  outOfStock,
  paymentProviderUnavailable,
  paymentRejected,
  productNotFound,
  transactionNotFound,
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
    expect(rejected.details).toEqual({ transactionId: 't' });
    const unavailable = toHttpError(paymentProviderUnavailable());
    expect(unavailable.message).toBe(
      'El proveedor de pagos no respondió. Estamos verificando tu pago.',
    );
  });

  it('maps the transaction codes to the catalog', () => {
    expect(statusFor('OUT_OF_STOCK')).toBe(409);
    expect(statusFor('IDEMPOTENCY_CONFLICT')).toBe(409);
    expect(statusFor('INVALID_TRANSITION')).toBe(409);
    expect(statusFor('TRANSACTION_NOT_FOUND')).toBe(404);
    expect(statusFor('CUSTOMER_NOT_FOUND')).toBe(404);
    expect(statusFor('DELIVERY_NOT_FOUND')).toBe(404);
    expect(toHttpError(outOfStock('p', 2, 1)).message).toBe(
      'No hay stock suficiente para esta compra.',
    );
    expect(toHttpError(invalidTransition('Transaction', 'APPROVED', 'VOIDED')).message).toBe(
      'La transacción ya no se puede modificar.',
    );
    expect(toHttpError(transactionNotFound('t')).message).toBe('La transacción no existe.');
    expect(toHttpError(customerNotFound('c')).message).toBe('El cliente no existe.');
    expect(toHttpError(deliveryNotFound('d')).message).toBe('La entrega no existe.');
    expect(toHttpError(idempotencyConflict('k')).message).toBe(
      'Esta solicitud ya se envió con otros datos.',
    );
    expect(toHttpError(idempotencyKeyTaken('k')).message).toBe(
      'Esta solicitud ya se está procesando.',
    );
  });

  it('exposes only the public detail keys', () => {
    const leaky = paymentRejected({
      transactionId: 't',
      cardToken: 'tok',
      providerError: 'x',
      reason: 'y',
    });
    expect(toHttpError(leaky).details).toEqual({ transactionId: 't' });
    expect(toHttpError(outOfStock('p', 2, 1)).details).toEqual({ available: 1 });
    expect(toHttpError(paymentProviderUnavailable({ reason: 'TIMEOUT' })).details).toBeUndefined();
  });

  it('exposes statusFor', () => {
    expect(statusFor('VALIDATION')).toBe(400);
    expect(statusFor('PRODUCT_NOT_FOUND')).toBe(404);
  });
});
