import { HttpException } from '@nestjs/common';

import { ApiErrorDetails } from '../response/api-response';

export class HttpError extends HttpException {
  constructor(
    status: number,
    readonly code: string,
    message: string,
    readonly details?: ApiErrorDetails,
  ) {
    super(message, status);
  }
}
