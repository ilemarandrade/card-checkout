import { ApiProperty } from '@nestjs/swagger';

import type { CustomerView } from '../../application/get-customer.use-case';

export class CustomerResponse {
  @ApiProperty({ description: 'Identificador del cliente.', format: 'uuid' })
  id!: string;

  @ApiProperty({ description: 'Nombre completo.', example: 'Ana Pérez' })
  fullName!: string;

  @ApiProperty({ description: 'Correo enmascarado.', example: 'a**@mail.com' })
  email!: string;

  @ApiProperty({ description: 'Últimos 4 dígitos del celular.', example: '4567' })
  phoneLast4!: string;

  static from(view: CustomerView): CustomerResponse {
    const response = new CustomerResponse();
    response.id = view.id;
    response.fullName = view.fullName;
    response.email = view.email;
    response.phoneLast4 = view.phoneLast4;
    return response;
  }
}
