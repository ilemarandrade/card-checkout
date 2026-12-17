import { ApiProperty } from '@nestjs/swagger';

import type { ProductStock } from '../../../application/use-cases/get-product-stock.use-case';

export class ProductStockResponse {
  @ApiProperty({
    description: 'Identificador del producto.',
    format: 'uuid',
    example: '0f8b6d4e-1a2b-4c3d-8e9f-000000000001',
  })
  productId!: string;

  @ApiProperty({ description: 'Unidades disponibles.', minimum: 0, example: 30 })
  available!: number;

  static from(stock: ProductStock): ProductStockResponse {
    const response = new ProductStockResponse();
    response.productId = stock.productId;
    response.available = stock.available;
    return response;
  }
}
