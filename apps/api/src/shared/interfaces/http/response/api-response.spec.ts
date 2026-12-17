import { failure, success } from './api-response';

describe('api-response', () => {
  it('builds a success envelope with default code and message, keys in order', () => {
    const body = success(200, 't1', { a: 1 });
    expect(body).toEqual({
      status: 200,
      meta: { traceId: 't1' },
      code: 'OK',
      message: 'Solicitud ejecutada correctamente.',
      data: { a: 1 },
    });
    expect(Object.keys(body)).toEqual(['status', 'meta', 'code', 'message', 'data']);
  });

  it('accepts a custom code, message and pagination', () => {
    const pagination = { page: 1, limit: 10, total: 1, totalPages: 1, hasNext: false };
    const body = success(201, 't1', [], { code: 'CREATED', message: 'Listo.', pagination });
    expect(body.code).toBe('CREATED');
    expect(body.message).toBe('Listo.');
    expect(body.meta).toEqual({ traceId: 't1', pagination });
  });

  it('builds a failure envelope with null data by default', () => {
    expect(failure(404, 't1', 'NOT_FOUND', 'El recurso no existe.')).toEqual({
      status: 404,
      meta: { traceId: 't1' },
      code: 'NOT_FOUND',
      message: 'El recurso no existe.',
      data: null,
    });
  });

  it('carries error details when given', () => {
    const details = { errors: [{ field: 'id', message: 'id debe ser un UUID' }] };
    expect(failure(400, 't1', 'VALIDATION', 'x', details).data).toEqual(details);
  });
});
