import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { isUUID } from 'class-validator';

import { HttpError } from './errors/http-error';
import type { HttpRequest } from './http-types';

export const IDEMPOTENCY_KEY_HEADER = 'Idempotency-Key';

/** Reads the `Idempotency-Key` header; missing or not a UUID v4 answers 400 VALIDATION. */
export const IdempotencyKey = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const req = context.switchToHttp().getRequest<HttpRequest>();
  const value = req.headers[IDEMPOTENCY_KEY_HEADER.toLowerCase()];
  if (typeof value !== 'string' || !isUUID(value, 4)) {
    throw new HttpError(400, 'VALIDATION', 'La solicitud tiene datos inválidos.', {
      errors: [
        {
          field: IDEMPOTENCY_KEY_HEADER,
          message: 'Idempotency-Key es obligatorio y debe ser un UUID v4',
        },
      ],
    });
  }
  return value;
});
