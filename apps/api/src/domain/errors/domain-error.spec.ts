import { productNotFound, validationError } from './domain-error';

describe('domain errors', () => {
  it('validationError con y sin details', () => {
    expect(validationError('bad')).toEqual({ code: 'VALIDATION', message: 'bad' });
    expect(validationError('bad', { a: 1 })).toEqual({
      code: 'VALIDATION',
      message: 'bad',
      details: { a: 1 },
    });
  });

  it('productNotFound', () => {
    expect(productNotFound('abc')).toEqual({
      code: 'PRODUCT_NOT_FOUND',
      message: 'Product abc not found',
      details: { productId: 'abc' },
    });
  });
});
