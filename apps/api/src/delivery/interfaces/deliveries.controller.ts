import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';

import { DeliveryResponse } from './dto/delivery.response';
import { unwrapOrThrow } from '../../shared/interfaces/http/errors/result-to-http';
import {
  ApiEnvelopeError,
  ApiEnvelopeOk,
} from '../../shared/interfaces/http/swagger/api-envelope.decorators';
import {
  commonErrorExamples,
  deliveryErrorExamples,
  deliveryExamples,
} from '../../shared/interfaces/http/swagger/swagger-examples';
import { uuidPipe } from '../../shared/interfaces/http/validation';
import { GetDelivery } from '../application/get-delivery.use-case';

@ApiTags('Deliveries')
@Controller('deliveries')
export class DeliveriesController {
  constructor(private readonly getDelivery: GetDelivery) {}

  @Get(':id')
  @ApiOperation({ operationId: 'Deliveries_get', summary: 'Consulta una entrega' })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'Identificador de la entrega.',
    example: deliveryExamples.delivery.id,
  })
  @ApiEnvelopeOk(DeliveryResponse, deliveryExamples.delivery)
  @ApiEnvelopeError(400, { invalidId: deliveryErrorExamples.invalidId })
  @ApiEnvelopeError(404, { deliveryNotFound: deliveryErrorExamples.deliveryNotFound })
  @ApiEnvelopeError(429, { rateLimited: commonErrorExamples.rateLimited })
  @ApiEnvelopeError(500, { internalError: commonErrorExamples.internalError })
  async get(@Param('id', uuidPipe) id: string): Promise<DeliveryResponse> {
    return DeliveryResponse.from(unwrapOrThrow(await this.getDelivery.execute(id)));
  }
}
