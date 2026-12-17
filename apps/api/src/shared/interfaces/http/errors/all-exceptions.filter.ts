import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
  HttpException,
} from '@nestjs/common';

import { HttpRequest, HttpResponse } from '../http-types';
import { HttpError } from './http-error';
import { writeRequestLog } from '../logging/request-log.interceptor';
import { ApiErrorDetails, failure } from '../response/api-response';

interface Mapped {
  status: number;
  code: string;
  message: string;
  details?: ApiErrorDetails;
}

const INTERNAL: Mapped = { status: 500, code: 'INTERNAL', message: 'Ocurrió un error inesperado.' };

const BY_STATUS: Record<number, { code: string; message: string }> = {
  404: { code: 'NOT_FOUND', message: 'El recurso no existe.' },
  413: { code: 'PAYLOAD_TOO_LARGE', message: 'La solicitud es demasiado grande.' },
  415: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'El formato de la solicitud no es compatible.' },
  429: {
    code: 'RATE_LIMITED',
    message: 'Demasiadas solicitudes. Intenta de nuevo en un momento.',
  },
};

const HTTP_ERROR = { code: 'HTTP_ERROR', message: 'No pudimos procesar la solicitud.' };
const INVALID_JSON = {
  status: 400,
  code: 'INVALID_JSON',
  message: 'El cuerpo de la solicitud no es JSON válido.',
};

/** Body-parser errors are plain objects (not HttpException) carrying `type` and `status`. */
function bodyParserError(exception: unknown): { type: string; status: number } | undefined {
  if (typeof exception !== 'object' || exception === null) return undefined;
  const { type, status } = exception as { type?: unknown; status?: unknown };
  return typeof type === 'string' && typeof status === 'number' ? { type, status } : undefined;
}

function map(exception: unknown): Mapped {
  if (exception instanceof HttpError) {
    return {
      status: exception.getStatus(),
      code: exception.code,
      message: exception.message,
      details: exception.details,
    };
  }
  const parser = bodyParserError(exception);
  if (parser) {
    if (parser.type === 'entity.parse.failed') return INVALID_JSON;
    const known = BY_STATUS[parser.status];
    if (known) return { status: parser.status, ...known };
    if (parser.status >= 400 && parser.status < 500)
      return { status: parser.status, ...HTTP_ERROR };
    return INTERNAL;
  }
  // Nest turns the body-parser SyntaxError (malformed JSON) into a plain BadRequestException;
  // validation errors in this project are HttpError, so a plain one can only be a bad body.
  if (exception instanceof BadRequestException && exception.constructor === BadRequestException) {
    return INVALID_JSON;
  }
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    if (status >= 500) return INTERNAL;
    const known = BY_STATUS[status];
    return { status, ...(known ?? HTTP_ERROR) };
  }
  return INTERNAL;
}

/** Turns every exception into the standard error envelope. Never leaks stacks or internal messages. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<HttpRequest>();
    const res = http.getResponse<HttpResponse>();
    const mapped = map(exception);

    if (mapped.status >= 500) {
      const error = exception instanceof Error ? exception : new Error(String(exception));
      writeRequestLog(req, mapped.status, {
        error: { name: error.name, message: error.message },
        stack: error.stack,
      });
    } else {
      writeRequestLog(req, mapped.status);
    }

    res
      .status(mapped.status)
      .json(failure(mapped.status, req.traceId ?? '', mapped.code, mapped.message, mapped.details));
  }
}
