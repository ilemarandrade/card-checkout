import { applyDecorators, Type } from '@nestjs/common';
import { ApiExtraModels, ApiResponse, getSchemaPath } from '@nestjs/swagger';

import { ErrorExample, EXAMPLE_TRACE_ID } from './swagger-examples';
import { failure, success } from '../response/api-response';

const metaSchema = {
  type: 'object',
  properties: {
    traceId: { type: 'string', format: 'uuid' },
    pagination: {
      type: 'object',
      properties: {
        page: { type: 'integer' },
        limit: { type: 'integer' },
        total: { type: 'integer' },
        totalPages: { type: 'integer' },
        hasNext: { type: 'boolean' },
      },
    },
  },
  required: ['traceId'],
};

const baseHeaders = {
  'X-Trace-Id': { description: 'Id de la petición.', schema: { type: 'string', format: 'uuid' } },
  'X-RateLimit-Limit': {
    description: 'Peticiones permitidas por minuto.',
    schema: { type: 'integer' },
  },
  'X-RateLimit-Remaining': {
    description: 'Peticiones restantes en la ventana.',
    schema: { type: 'integer' },
  },
  'X-RateLimit-Reset': {
    description: 'Segundos hasta que se reinicia la ventana.',
    schema: { type: 'integer' },
  },
};

const retryAfterHeader = {
  'Retry-After': { description: 'Segundos de espera.', schema: { type: 'integer' } },
};

function envelope(dataSchema: object, status: number): object {
  return {
    type: 'object',
    properties: {
      status: { type: 'integer', example: status },
      meta: metaSchema,
      code: { type: 'string', example: 'OK' },
      message: { type: 'string', example: 'Solicitud ejecutada correctamente.' },
      data: dataSchema,
    },
    required: ['status', 'meta', 'code', 'message', 'data'],
  };
}

/** Documents a 200 response with the DTO inside `data`. */
export function ApiEnvelopeOk(
  dto: Type<unknown>,
  example?: unknown,
): MethodDecorator & ClassDecorator {
  return applyDecorators(
    ApiExtraModels(dto),
    ApiResponse({
      status: 200,
      description: 'Solicitud ejecutada correctamente.',
      headers: baseHeaders,
      content: {
        'application/json': {
          schema: envelope({ $ref: getSchemaPath(dto) }, 200),
          ...(example === undefined
            ? {}
            : { examples: { ok: { value: success(200, EXAMPLE_TRACE_ID, example) } } }),
        },
      },
    }),
  );
}

/** Documents a success response (any 2xx) with the DTO inside `data` and named examples. */
export function ApiEnvelopeSuccess(
  status: number,
  dto: Type<unknown>,
  description: string,
  examples: Record<string, { code: string; message: string; data: unknown }>,
): MethodDecorator & ClassDecorator {
  const named = Object.fromEntries(
    Object.entries(examples).map(([name, example]) => [
      name,
      {
        value: success(status, EXAMPLE_TRACE_ID, example.data, {
          code: example.code,
          message: example.message,
        }),
      },
    ]),
  );
  return applyDecorators(
    ApiExtraModels(dto),
    ApiResponse({
      status,
      description,
      headers: baseHeaders,
      content: {
        'application/json': {
          schema: envelope({ $ref: getSchemaPath(dto) }, status),
          examples: named,
        },
      },
    }),
  );
}

/** Documents a paginated 200 response: an array of the DTO in `data` and `meta.pagination`. */
export function ApiEnvelopePaginated(
  dto: Type<unknown>,
  example?: unknown[],
  emptyExample?: unknown[],
): MethodDecorator & ClassDecorator {
  return applyDecorators(
    ApiExtraModels(dto),
    ApiResponse({
      status: 200,
      description: 'Página de resultados.',
      headers: baseHeaders,
      content: {
        'application/json': {
          schema: envelope({ type: 'array', items: { $ref: getSchemaPath(dto) } }, 200),
          ...(example === undefined
            ? {}
            : {
                examples: {
                  ok: {
                    value: success(200, EXAMPLE_TRACE_ID, example, {
                      pagination: {
                        page: 1,
                        limit: 10,
                        total: example.length,
                        totalPages: 1,
                        hasNext: false,
                      },
                    }),
                  },
                  ...(emptyExample === undefined
                    ? {}
                    : {
                        emptyPage: {
                          value: success(200, EXAMPLE_TRACE_ID, emptyExample, {
                            pagination: {
                              page: 3,
                              limit: 10,
                              total: 20,
                              totalPages: 2,
                              hasNext: false,
                            },
                          }),
                        },
                      }),
                },
              }),
        },
      },
    }),
  );
}

/** Documents an error response with one named example per case. */
export function ApiEnvelopeError(
  status: number,
  examples: Record<string, ErrorExample>,
): MethodDecorator & ClassDecorator {
  const named = Object.fromEntries(
    Object.entries(examples).map(([name, example]) => [
      name,
      { value: failure(status, EXAMPLE_TRACE_ID, example.code, example.message, example.data) },
    ]),
  );
  return ApiResponse({
    status,
    description: Object.values(examples)[0]?.message ?? 'Error.',
    headers: status === 429 ? { ...baseHeaders, ...retryAfterHeader } : baseHeaders,
    content: {
      'application/json': {
        schema: envelope(
          {
            type: 'object',
            nullable: true,
            properties: { errors: { type: 'array', items: { type: 'object' } } },
          },
          status,
        ),
        examples: named,
      },
    },
  });
}
