import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { CheckoutConfigResponse } from './dto/checkout-config.response';
import { unwrapOrThrow } from '../../shared/interfaces/http/errors/result-to-http';
import {
  ApiEnvelopeError,
  ApiEnvelopeOk,
} from '../../shared/interfaces/http/swagger/api-envelope.decorators';
import {
  checkoutExamples,
  commonErrorExamples,
} from '../../shared/interfaces/http/swagger/swagger-examples';
import { GetCheckoutConfig } from '../application/get-checkout-config.use-case';

@ApiTags('Checkout')
@Controller('checkout')
export class CheckoutController {
  constructor(private readonly getCheckoutConfig: GetCheckoutConfig) {}

  @Get('config')
  @ApiOperation({
    operationId: 'Checkout_getConfig',
    summary: 'Consulta la configuración del pago',
    description:
      'Tarifas en centavos COP y los dos tokens de aceptación del proveedor de pagos con sus enlaces, para mostrar los términos antes de pagar.',
  })
  @ApiEnvelopeOk(CheckoutConfigResponse, checkoutExamples.checkoutConfig)
  @ApiEnvelopeError(429, { rateLimited: commonErrorExamples.rateLimited })
  @ApiEnvelopeError(500, { internalError: commonErrorExamples.internalError })
  @ApiEnvelopeError(502, {
    providerUnavailable: checkoutExamples.providerUnavailable,
    providerConfig: checkoutExamples.providerConfig,
  })
  async getConfig(): Promise<CheckoutConfigResponse> {
    return CheckoutConfigResponse.from(unwrapOrThrow(await this.getCheckoutConfig.execute()));
  }
}
