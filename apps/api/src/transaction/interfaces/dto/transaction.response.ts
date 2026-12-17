import { ApiProperty } from '@nestjs/swagger';

import type { TransactionView } from '../../application/transaction.view';
import type { CardBrand, TransactionStatus } from '../../domain/transaction-status';

export class TransactionAmountsResponse {
  @ApiProperty({ description: 'Subtotal de los productos, en centavos COP.', example: 18990000 })
  productInCents!: number;

  @ApiProperty({ description: 'Tarifa base, en centavos COP.', example: 300000 })
  baseFeeInCents!: number;

  @ApiProperty({ description: 'Costo de envío, en centavos COP.', example: 1000000 })
  deliveryFeeInCents!: number;

  @ApiProperty({ description: 'Total a cobrar, en centavos COP.', example: 20290000 })
  totalInCents!: number;
}

export class TransactionResponse {
  @ApiProperty({ format: 'uuid', example: '5b0f7d2a-6c1e-4f3b-9a8d-2e4c6a8b0d1f' })
  id!: string;

  @ApiProperty({
    description: 'Referencia enviada al proveedor de pagos.',
    example: 'CC-5b0f7d2a-6c1e-4f3b-9a8d-2e4c6a8b0d1f',
  })
  reference!: string;

  @ApiProperty({
    enum: ['PENDING', 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR'],
    example: 'PENDING',
  })
  status!: TransactionStatus;

  @ApiProperty({ format: 'uuid', example: '0f8b6d4e-1a2b-4c3d-8e9f-000000000001' })
  productId!: string;

  @ApiProperty({ minimum: 1, maximum: 5, example: 1 })
  quantity!: number;

  @ApiProperty({ minimum: 1, maximum: 36, example: 1 })
  installments!: number;

  @ApiProperty({ type: TransactionAmountsResponse })
  amounts!: TransactionAmountsResponse;

  @ApiProperty({ enum: ['VISA', 'MASTERCARD'], example: 'VISA' })
  cardBrand!: CardBrand;

  @ApiProperty({ example: '4242' })
  cardLast4!: string;

  @ApiProperty({ format: 'uuid', example: '7c1d9e3f-8a2b-4c5d-9e6f-1a3b5c7d9e0f' })
  customerId!: string;

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    type: String,
    example: '2d4f6a8c-0e1b-4d3f-8a5c-7e9b1d3f5a7c',
  })
  deliveryId!: string | null;

  @ApiProperty({
    format: 'date-time',
    description: 'Fecha de creación en UTC.',
    example: '2026-12-17T10:00:00.000Z',
  })
  createdAt!: string;

  static from(view: TransactionView): TransactionResponse {
    const response = new TransactionResponse();
    response.id = view.id;
    response.reference = view.reference;
    response.status = view.status;
    response.productId = view.productId;
    response.quantity = view.quantity;
    response.installments = view.installments;
    response.amounts = { ...view.amounts };
    response.cardBrand = view.cardBrand;
    response.cardLast4 = view.cardLast4;
    response.customerId = view.customerId;
    response.deliveryId = view.deliveryId;
    response.createdAt = view.createdAt;
    return response;
  }
}
