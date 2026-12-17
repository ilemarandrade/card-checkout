import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

import type { CreateTransactionInput } from '../../application/create-transaction.input';
import type { CardBrand } from '../../domain/transaction-status';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;
const stripSpaces = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.replace(/\s+/g, '') : value;

export class CustomerRequest {
  @ApiProperty({
    description: 'Nombre completo.',
    minLength: 2,
    maxLength: 120,
    example: 'Ana Pérez',
  })
  @Transform(trim)
  @IsString({ message: 'customer.fullName debe ser un texto' })
  @MinLength(2, { message: 'customer.fullName debe tener entre 2 y 120 caracteres' })
  @MaxLength(120, { message: 'customer.fullName debe tener entre 2 y 120 caracteres' })
  fullName!: string;

  @ApiProperty({ description: 'Correo electrónico.', format: 'email', example: 'ana@example.com' })
  @Transform(trim)
  @IsEmail({}, { message: 'customer.email debe ser un correo electrónico válido' })
  email!: string;

  @ApiProperty({
    description: 'Celular colombiano de 10 dígitos, sin espacios.',
    pattern: '^3\\d{9}$',
    example: '3001234567',
  })
  @Transform(stripSpaces)
  @Matches(/^3\d{9}$/, { message: 'customer.phone debe ser un celular colombiano de 10 dígitos' })
  phone!: string;
}

export class DeliveryRequest {
  @ApiProperty({
    description: 'Dirección de entrega.',
    minLength: 2,
    maxLength: 120,
    example: 'Calle 1 # 2-3',
  })
  @Transform(trim)
  @IsString({ message: 'delivery.addressLine debe ser un texto' })
  @MinLength(2, { message: 'delivery.addressLine debe tener entre 2 y 120 caracteres' })
  @MaxLength(120, { message: 'delivery.addressLine debe tener entre 2 y 120 caracteres' })
  addressLine!: string;

  @ApiProperty({ description: 'Ciudad.', minLength: 2, maxLength: 120, example: 'Bogotá' })
  @Transform(trim)
  @IsString({ message: 'delivery.city debe ser un texto' })
  @MinLength(2, { message: 'delivery.city debe tener entre 2 y 120 caracteres' })
  @MaxLength(120, { message: 'delivery.city debe tener entre 2 y 120 caracteres' })
  city!: string;

  @ApiProperty({
    description: 'Departamento o región.',
    minLength: 2,
    maxLength: 120,
    example: 'Cundinamarca',
  })
  @Transform(trim)
  @IsString({ message: 'delivery.region debe ser un texto' })
  @MinLength(2, { message: 'delivery.region debe tener entre 2 y 120 caracteres' })
  @MaxLength(120, { message: 'delivery.region debe tener entre 2 y 120 caracteres' })
  region!: string;
}

export class PaymentRequest {
  @ApiProperty({
    description: 'Token de la tarjeta generado por el proveedor de pagos desde el navegador.',
    example: 'tok_test_1234_abcd',
  })
  @IsString({ message: 'payment.cardToken debe ser un texto' })
  @MinLength(1, { message: 'payment.cardToken es obligatorio' })
  @MaxLength(255, { message: 'payment.cardToken es demasiado largo' })
  cardToken!: string;

  @ApiProperty({ enum: ['VISA', 'MASTERCARD'], example: 'VISA' })
  @IsIn(['VISA', 'MASTERCARD'], { message: 'payment.cardBrand debe ser VISA o MASTERCARD' })
  cardBrand!: CardBrand;

  @ApiProperty({
    description: 'Últimos 4 dígitos de la tarjeta.',
    pattern: '^\\d{4}$',
    example: '4242',
  })
  @Matches(/^\d{4}$/, { message: 'payment.cardLast4 debe tener 4 dígitos' })
  cardLast4!: string;

  @ApiPropertyOptional({
    description: 'Nombre del titular.',
    minLength: 2,
    maxLength: 60,
    example: 'ANA PEREZ',
  })
  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'payment.cardHolder debe ser un texto' })
  @MinLength(2, { message: 'payment.cardHolder debe tener entre 2 y 60 caracteres' })
  @MaxLength(60, { message: 'payment.cardHolder debe tener entre 2 y 60 caracteres' })
  cardHolder?: string;

  @ApiProperty({ description: 'Número de cuotas.', minimum: 1, maximum: 36, example: 1 })
  @IsInt({ message: 'payment.installments debe ser un número entero' })
  @Min(1, { message: 'payment.installments debe estar entre 1 y 36' })
  @Max(36, { message: 'payment.installments debe estar entre 1 y 36' })
  installments!: number;

  @ApiProperty({ description: 'Token de aceptación de los términos.', example: 'eyJhbGciOi...' })
  @IsString({ message: 'payment.acceptanceToken debe ser un texto' })
  @MinLength(1, { message: 'payment.acceptanceToken es obligatorio' })
  @MaxLength(2000, { message: 'payment.acceptanceToken es demasiado largo' })
  acceptanceToken!: string;

  @ApiProperty({
    description: 'Token de autorización de datos personales.',
    example: 'eyJhbGciOi...',
  })
  @IsString({ message: 'payment.personalDataAuthToken debe ser un texto' })
  @MinLength(1, { message: 'payment.personalDataAuthToken es obligatorio' })
  @MaxLength(2000, { message: 'payment.personalDataAuthToken es demasiado largo' })
  personalDataAuthToken!: string;
}

export class CreateTransactionRequest {
  @ApiProperty({
    format: 'uuid',
    description: 'Producto a comprar.',
    example: '0f8b6d4e-1a2b-4c3d-8e9f-000000000001',
  })
  @IsUUID(undefined, { message: 'productId debe ser un UUID' })
  productId!: string;

  @ApiProperty({ minimum: 1, maximum: 5, description: 'Unidades.', example: 1 })
  @IsInt({ message: 'quantity debe ser un número entero' })
  @Min(1, { message: 'quantity debe estar entre 1 y 5' })
  @Max(5, { message: 'quantity debe estar entre 1 y 5' })
  quantity!: number;

  @ApiProperty({ type: CustomerRequest })
  @IsObject({ message: 'customer es obligatorio' })
  @ValidateNested()
  @Type(() => CustomerRequest)
  customer!: CustomerRequest;

  @ApiProperty({ type: DeliveryRequest })
  @IsObject({ message: 'delivery es obligatorio' })
  @ValidateNested()
  @Type(() => DeliveryRequest)
  delivery!: DeliveryRequest;

  @ApiProperty({ type: PaymentRequest })
  @IsObject({ message: 'payment es obligatorio' })
  @ValidateNested()
  @Type(() => PaymentRequest)
  payment!: PaymentRequest;

  toInput(idempotencyKey: string): CreateTransactionInput {
    const {
      cardToken,
      cardBrand,
      cardLast4,
      installments,
      acceptanceToken,
      personalDataAuthToken,
    } = this.payment;
    return {
      idempotencyKey,
      productId: this.productId,
      quantity: this.quantity,
      customer: {
        fullName: this.customer.fullName,
        email: this.customer.email,
        phone: this.customer.phone,
      },
      delivery: {
        addressLine: this.delivery.addressLine,
        city: this.delivery.city,
        region: this.delivery.region,
      },
      payment: {
        cardToken,
        cardBrand,
        cardLast4,
        installments,
        acceptanceToken,
        personalDataAuthToken,
      },
    };
  }
}
