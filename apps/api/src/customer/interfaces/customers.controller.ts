import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';

import { CustomerResponse } from './dto/customer.response';
import { unwrapOrThrow } from '../../shared/interfaces/http/errors/result-to-http';
import {
  ApiEnvelopeError,
  ApiEnvelopeOk,
} from '../../shared/interfaces/http/swagger/api-envelope.decorators';
import {
  commonErrorExamples,
  customerErrorExamples,
  customerExamples,
} from '../../shared/interfaces/http/swagger/swagger-examples';
import { uuidPipe } from '../../shared/interfaces/http/validation';
import { GetCustomer } from '../application/get-customer.use-case';

@ApiTags('Customers')
@Controller('customers')
export class CustomersController {
  constructor(private readonly getCustomer: GetCustomer) {}

  @Get(':id')
  @ApiOperation({
    operationId: 'Customers_get',
    summary: 'Consulta un cliente',
    description:
      'Datos mínimos: el correo va enmascarado y del celular solo los últimos 4 dígitos.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'Identificador del cliente.',
    example: customerExamples.customer.id,
  })
  @ApiEnvelopeOk(CustomerResponse, customerExamples.customer)
  @ApiEnvelopeError(400, { invalidId: customerErrorExamples.invalidId })
  @ApiEnvelopeError(404, { customerNotFound: customerErrorExamples.customerNotFound })
  @ApiEnvelopeError(429, { rateLimited: commonErrorExamples.rateLimited })
  @ApiEnvelopeError(500, { internalError: commonErrorExamples.internalError })
  async get(@Param('id', uuidPipe) id: string): Promise<CustomerResponse> {
    return CustomerResponse.from(unwrapOrThrow(await this.getCustomer.execute(id)));
  }
}
