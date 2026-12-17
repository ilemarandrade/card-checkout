import { ApiProperty } from '@nestjs/swagger';

import type { CheckoutConfig } from '../../application/get-checkout-config.use-case';

export class AcceptanceResponse {
  @ApiProperty({
    description: 'Token de aceptación de los términos y condiciones.',
    example: 'eyJhbGciOiJIUzI1NiJ9.acceptance-example',
  })
  acceptanceToken!: string;

  @ApiProperty({
    description: 'Enlace a los términos y condiciones.',
    format: 'uri',
    example: 'https://example.com/terminos.pdf',
  })
  acceptancePermalink!: string;

  @ApiProperty({
    description: 'Token de autorización del tratamiento de datos personales.',
    example: 'eyJhbGciOiJIUzI1NiJ9.personal-data-example',
  })
  personalDataAuthToken!: string;

  @ApiProperty({
    description: 'Enlace a la política de datos personales.',
    format: 'uri',
    example: 'https://example.com/datos-personales.pdf',
  })
  personalDataPermalink!: string;
}

export class CheckoutConfigResponse {
  @ApiProperty({ description: 'Tarifa base en centavos COP.', minimum: 0, example: 300000 })
  baseFeeInCents!: number;

  @ApiProperty({ description: 'Tarifa de entrega en centavos COP.', minimum: 0, example: 1000000 })
  deliveryFeeInCents!: number;

  @ApiProperty({ description: 'Moneda de los montos.', enum: ['COP'], example: 'COP' })
  currency!: 'COP';

  @ApiProperty({ description: 'Tokens de aceptación y sus enlaces.', type: AcceptanceResponse })
  acceptance!: AcceptanceResponse;

  static from(config: CheckoutConfig): CheckoutConfigResponse {
    const response = new CheckoutConfigResponse();
    response.baseFeeInCents = config.baseFeeInCents;
    response.deliveryFeeInCents = config.deliveryFeeInCents;
    response.currency = config.currency;
    response.acceptance = {
      acceptanceToken: config.acceptance.acceptanceToken,
      acceptancePermalink: config.acceptance.acceptancePermalink,
      personalDataAuthToken: config.acceptance.personalDataAuthToken,
      personalDataPermalink: config.acceptance.personalDataPermalink,
    };
    return response;
  }
}
