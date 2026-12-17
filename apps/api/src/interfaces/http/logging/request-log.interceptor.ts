import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';

import { HttpRequest, HttpResponse } from '../http-types';

export interface RequestLogExtras {
  error?: { name: string; message: string };
  stack?: string;
}

function levelFor(status: number): 'info' | 'warn' | 'error' {
  if (status >= 500) return 'error';
  return status >= 400 ? 'warn' : 'info';
}

/** Writes the one-line "request completed" log (no query string, no bodies, no PII). */
export function writeRequestLog(
  req: HttpRequest,
  status: number,
  extras: RequestLogExtras = {},
): void {
  const logger = new Logger('Http');
  const entry = {
    message: 'request completed',
    method: req.method,
    path: (req.originalUrl ?? req.url).split('?')[0],
    status,
    durationMs: req.startedAt === undefined ? 0 : Date.now() - req.startedAt,
    ...extras,
  };
  const level = levelFor(status);
  if (level === 'error') logger.error(entry);
  else if (level === 'warn') logger.warn(entry);
  else logger.log(entry);
}

/** Logs successful requests; failed ones are logged by the exception filter. */
@Injectable()
export class RequestLogInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest<HttpRequest>();
    const res = http.getResponse<HttpResponse>();
    return next.handle().pipe(tap(() => writeRequestLog(req, res.statusCode)));
  }
}
