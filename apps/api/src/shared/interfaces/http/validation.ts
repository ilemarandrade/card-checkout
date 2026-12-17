import { ParseUUIDPipe, ValidationError } from '@nestjs/common';

import { HttpError } from './errors/http-error';

const VALIDATION_MESSAGE = 'La solicitud tiene datos inválidos.';

/** Spanish texts for the checks that class-validator does not attach a decorator message to. */
const SPANISH_DEFAULTS: Record<string, (field: string) => string> = {
  whitelistValidation: (field) => `${field} no está permitido`,
  nestedValidation: (field) => `${field} debe ser un objeto o una lista válida`,
};

type FieldError = { field: string; message: string };

function collect(errors: ValidationError[], prefix: string, out: FieldError[]): void {
  for (const error of errors) {
    const field = prefix ? `${prefix}.${error.property}` : error.property;
    const constraints = error.constraints ?? {};
    const [key] = Object.keys(constraints);
    if (key !== undefined) {
      const known = SPANISH_DEFAULTS[key];
      out.push({ field, message: known ? known(field) : (constraints[key] ?? '') });
    }
    if (error.children?.length) collect(error.children, field, out);
  }
}

export function validationExceptionFactory(errors: ValidationError[]): HttpError {
  const list: FieldError[] = [];
  collect(errors, '', list);
  return new HttpError(400, 'VALIDATION', VALIDATION_MESSAGE, { errors: list });
}

export const uuidPipe = new ParseUUIDPipe({
  exceptionFactory: () =>
    new HttpError(400, 'VALIDATION', VALIDATION_MESSAGE, {
      errors: [{ field: 'id', message: 'id debe ser un UUID' }],
    }),
});
