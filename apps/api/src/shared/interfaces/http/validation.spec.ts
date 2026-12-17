import { ValidationError } from '@nestjs/common';

import { HttpError } from './errors/http-error';
import { uuidPipe, validationExceptionFactory } from './validation';

describe('validationExceptionFactory', () => {
  it('uses the first constraint of each property', () => {
    const error = validationExceptionFactory([
      { property: 'limit', constraints: { max: 'limit debe estar entre 1 y 50', isInt: 'otro' } },
    ] as ValidationError[]);
    expect(error.getStatus()).toBe(400);
    expect(error.code).toBe('VALIDATION');
    expect(error.details).toEqual({
      errors: [{ field: 'limit', message: 'limit debe estar entre 1 y 50' }],
    });
  });

  it('flattens nested children with dot notation and array indexes', () => {
    const error = validationExceptionFactory([
      {
        property: 'items',
        children: [
          {
            property: '0',
            children: [{ property: 'quantity', constraints: { min: 'quantity inválida' } }],
          },
        ],
      },
    ] as ValidationError[]);
    expect(error.details?.errors).toEqual([
      { field: 'items.0.quantity', message: 'quantity inválida' },
    ]);
  });

  it('translates whitelist and nested validation defaults', () => {
    const error = validationExceptionFactory([
      {
        property: 'extra',
        constraints: { whitelistValidation: 'property extra should not exist' },
      },
      { property: 'customer', constraints: { nestedValidation: 'nested property must be...' } },
      { property: 'empty' },
    ] as ValidationError[]);
    expect(error.details?.errors).toEqual([
      { field: 'extra', message: 'extra no está permitido' },
      { field: 'customer', message: 'customer debe ser un objeto o una lista válida' },
    ]);
  });
});

describe('uuidPipe', () => {
  const metadata = { type: 'param', metatype: String, data: 'id' } as const;

  it('accepts a uuid', async () => {
    const id = '6f1c2a9e-3b7d-4e2a-9c1f-8a0b5d7e4c21';
    await expect(uuidPipe.transform(id, metadata)).resolves.toBe(id);
  });

  it('rejects anything else with a VALIDATION HttpError on field id', async () => {
    const error = await uuidPipe.transform('nope', metadata).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpError);
    expect((error as HttpError).details).toEqual({
      errors: [{ field: 'id', message: 'id debe ser un UUID' }],
    });
  });
});
