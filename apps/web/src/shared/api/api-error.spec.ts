import { ApiError } from './api-error';

describe('ApiError', () => {
  it('keeps its fields and defaults errors to []', () => {
    const error = new ApiError(404, 'No existe', 'NOT_FOUND', 't1');
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('ApiError');
    expect(error.errors).toEqual([]);
  });

  it('serializes to a plain object', () => {
    const errors = [{ field: 'page', message: 'mal' }];
    const plain = new ApiError(400, 'Inválido', 'VALIDATION', null, errors).toSerializable();
    expect(plain).toEqual({
      status: 400,
      message: 'Inválido',
      code: 'VALIDATION',
      traceId: null,
      errors,
    });
    expect(plain).not.toBeInstanceOf(Error);
  });
});
