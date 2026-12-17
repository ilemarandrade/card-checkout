import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';

import { ApiEnvelopeError, ApiEnvelopeOk } from './swagger/api-envelope.decorators';
import { commonErrorExamples } from './swagger/swagger-examples';

export class HealthDto {
  @ApiProperty({ example: 'ok' })
  status!: 'ok';
}

@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOperation({ operationId: 'Health_check', summary: 'Estado del servicio' })
  @ApiEnvelopeOk(HealthDto, { status: 'ok' })
  @ApiEnvelopeError(429, { rateLimited: commonErrorExamples.rateLimited })
  @ApiEnvelopeError(500, { internalError: commonErrorExamples.internalError })
  check(): HealthDto {
    return { status: 'ok' };
  }
}
