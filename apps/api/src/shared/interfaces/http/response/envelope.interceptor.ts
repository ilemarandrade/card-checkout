import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { map, Observable } from 'rxjs';

import { HttpRequest, HttpResponse } from '../http-types';
import { ApiResponse, success } from './api-response';
import { Paginated } from './paginated';
import { RESPONSE_MESSAGE_KEY } from './response-message.decorator';

/** Wraps whatever a handler returns in the standard success envelope. */
@Injectable()
export class EnvelopeInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<ApiResponse<unknown>> {
    const http = context.switchToHttp();
    const req = http.getRequest<HttpRequest>();
    const res = http.getResponse<HttpResponse>();
    const message = this.reflector.get<string | undefined>(
      RESPONSE_MESSAGE_KEY,
      context.getHandler(),
    );

    return next.handle().pipe(
      map((value: unknown) => {
        const traceId = req.traceId ?? '';
        if (value instanceof Paginated) {
          return success(res.statusCode, traceId, value.items, {
            message,
            pagination: value.pagination,
          });
        }
        const code = res.statusCode === 201 ? 'CREATED' : undefined;
        return success(res.statusCode, traceId, value === undefined ? null : value, {
          code,
          message,
        });
      }),
    );
  }
}
