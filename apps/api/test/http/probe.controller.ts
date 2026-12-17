import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Logger,
  Param,
  Post,
  Query,
} from '@nestjs/common';

import { DomainErrorCode } from '../../src/domain/errors/domain-error';
import { err } from '../../src/domain/shared/result';
import { PaginationQuery } from '../../src/interfaces/http/dto/pagination.query';
import { unwrapOrThrow } from '../../src/interfaces/http/errors/result-to-http';
import { Paginated } from '../../src/interfaces/http/response/paginated';
import { ResponseMessage } from '../../src/interfaces/http/response/response-message.decorator';
import { uuidPipe } from '../../src/interfaces/http/validation';

/** Test-only controller (never registered in AppModule) that exercises the HTTP base. */
@Controller('__probe')
export class ProbeController {
  @Get('boom')
  boom(): never {
    throw new Error('db down secret');
  }

  @Get('forbidden')
  forbidden(): never {
    throw new ForbiddenException('nope');
  }

  @Get('item/:id')
  item(@Param('id', uuidPipe) id: string): { id: string } {
    return { id };
  }

  @Get('page')
  page(@Query() query: PaginationQuery): Paginated<{ n: number }> {
    const items = Array.from({ length: query.limit }, (_, i) => ({ n: i }));
    return new Paginated(items, {
      page: query.page,
      limit: query.limit,
      total: 100,
      totalPages: Math.ceil(100 / query.limit),
      hasNext: query.page * query.limit < 100,
    });
  }

  @Get('domain/:code')
  domain(@Param('code') code: DomainErrorCode): never {
    return unwrapOrThrow(err({ code, message: 'internal detail' }));
  }

  @Get('message')
  @ResponseMessage('Mensaje propio.')
  message(): { ok: true } {
    return { ok: true };
  }

  @Get('empty')
  empty(): void {
    return undefined;
  }

  @Get('log')
  async log(): Promise<{ logged: true }> {
    await new Promise((resolve) => setTimeout(resolve, 1));
    new Logger('ProbeService').log('inside the request');
    return { logged: true };
  }

  @Post('echo')
  echo(@Body() body: Record<string, unknown>): Record<string, unknown> {
    new Logger('ProbeService').log('inside a post');
    return body;
  }
}
