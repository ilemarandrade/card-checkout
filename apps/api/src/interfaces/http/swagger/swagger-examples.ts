import { ApiErrorDetails } from '../response/api-response';

export interface ErrorExample {
  code: string;
  message: string;
  data?: ApiErrorDetails;
}

/** Named error examples shared by every operation; feature issues add their own. */
export const commonErrorExamples = {
  rateLimited: {
    code: 'RATE_LIMITED',
    message: 'Demasiadas solicitudes. Intenta de nuevo en un momento.',
  },
  internalError: { code: 'INTERNAL', message: 'Ocurrió un error inesperado.' },
  routeNotFound: { code: 'NOT_FOUND', message: 'El recurso no existe.' },
} satisfies Record<string, ErrorExample>;

export const EXAMPLE_TRACE_ID = '6f1c2a9e-3b7d-4e2a-9c1f-8a0b5d7e4c21';
