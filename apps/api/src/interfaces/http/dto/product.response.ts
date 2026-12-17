import { ApiProperty } from '@nestjs/swagger';

import type { Product } from '../../../domain/entities/product';

export class ProductResponse {
  @ApiProperty({
    description: 'Identificador del producto.',
    format: 'uuid',
    example: '0f8b6d4e-1a2b-4c3d-8e9f-000000000001',
  })
  id!: string;

  @ApiProperty({ description: 'Nombre del producto.', example: 'Audífonos inalámbricos' })
  name!: string;

  @ApiProperty({
    description: 'Descripción corta del producto.',
    example: 'Audífonos Bluetooth con cancelación de ruido y estuche de carga.',
  })
  description!: string;

  @ApiProperty({
    description: 'Precio en centavos de COP (entero).',
    minimum: 0,
    example: 18990000,
  })
  priceInCents!: number;

  @ApiProperty({ description: 'Moneda del precio.', enum: ['COP'], example: 'COP' })
  currency!: 'COP';

  @ApiProperty({ description: 'Unidades disponibles.', minimum: 0, example: 30 })
  stock!: number;

  @ApiProperty({
    description: 'Ruta de la imagen del producto.',
    example: '/images/products/audifonos-inalambricos.webp',
  })
  imageUrl!: string;

  static from(product: Product): ProductResponse {
    const response = new ProductResponse();
    response.id = product.id;
    response.name = product.name;
    response.description = product.description;
    response.priceInCents = product.priceInCents;
    response.currency = product.currency;
    response.stock = product.stock;
    response.imageUrl = product.imageUrl;
    return response;
  }
}
