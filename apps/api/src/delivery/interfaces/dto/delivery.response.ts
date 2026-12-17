import { ApiProperty } from '@nestjs/swagger';

import type { DeliveryView } from '../../application/get-delivery.use-case';
import type { DeliveryStatus } from '../../domain/delivery';

export class DeliveryResponse {
  @ApiProperty({ description: 'Identificador de la entrega.', format: 'uuid' })
  id!: string;

  @ApiProperty({ description: 'Transacción a la que pertenece.', format: 'uuid' })
  transactionId!: string;

  @ApiProperty({ description: 'Dirección.', example: 'Calle 1 # 2-3' })
  addressLine!: string;

  @ApiProperty({ description: 'Ciudad.', example: 'Bogotá' })
  city!: string;

  @ApiProperty({ description: 'Departamento.', example: 'Cundinamarca' })
  region!: string;

  @ApiProperty({
    description: 'Estado de la entrega.',
    enum: ['PENDING', 'ASSIGNED', 'CANCELLED'],
    example: 'PENDING',
  })
  status!: DeliveryStatus;

  static from(view: DeliveryView): DeliveryResponse {
    const response = new DeliveryResponse();
    response.id = view.id;
    response.transactionId = view.transactionId;
    response.addressLine = view.addressLine;
    response.city = view.city;
    response.region = view.region;
    response.status = view.status;
    return response;
  }
}
