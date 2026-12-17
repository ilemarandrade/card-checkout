import { Body, Controller, HttpCode, Post, Res } from '@nestjs/common';
import { ApiBody, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';

import { CreateTransactionRequest } from './dto/create-transaction.request';
import { TransactionResponse } from './dto/transaction.response';
import { unwrapOrThrow } from '../../shared/interfaces/http/errors/result-to-http';
import type { HttpResponse } from '../../shared/interfaces/http/http-types';
import {
  IDEMPOTENCY_KEY_HEADER,
  IdempotencyKey,
} from '../../shared/interfaces/http/idempotency-key.decorator';
import { ResponseMessage } from '../../shared/interfaces/http/response/response-message.decorator';
import {
  ApiEnvelopeError,
  ApiEnvelopeSuccess,
} from '../../shared/interfaces/http/swagger/api-envelope.decorators';
import {
  commonErrorExamples,
  transactionErrorExamples,
  transactionExamples,
} from '../../shared/interfaces/http/swagger/swagger-examples';
import { CreateTransaction } from '../application/create-transaction.use-case';

const CREATED_MESSAGE = 'Transacción creada.';

@ApiTags('Transactions')
@Controller('transactions')
export class TransactionsController {
  constructor(private readonly createTransaction: CreateTransaction) {}

  @Post()
  @HttpCode(201)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ResponseMessage(CREATED_MESSAGE)
  @ApiOperation({
    operationId: 'Transactions_create',
    summary: 'Crea una transacción y cobra con tarjeta',
    description:
      'Reserva el stock, crea la transacción `PENDING` y la entrega, y cobra con el proveedor de pagos. ' +
      'Recibe solo el token de la tarjeta: la API nunca recibe el número de tarjeta ni el CVC. ' +
      'Repetir la misma `Idempotency-Key` con el mismo cuerpo devuelve la transacción existente (200) sin cobrar de nuevo.',
  })
  @ApiHeader({
    name: IDEMPOTENCY_KEY_HEADER,
    required: true,
    description: 'UUID v4 único por intento de pago.',
    schema: { type: 'string', format: 'uuid' },
    example: '3f2b8c1e-5d4a-4b6c-9e7f-0a1b2c3d4e5f',
  })
  @ApiBody({ type: CreateTransactionRequest })
  @ApiEnvelopeSuccess(201, TransactionResponse, 'Transacción creada en estado PENDING.', {
    created: {
      code: 'CREATED',
      message: CREATED_MESSAGE,
      data: transactionExamples.created,
    },
  })
  @ApiEnvelopeSuccess(
    200,
    TransactionResponse,
    'Repetición idempotente: misma key y mismo cuerpo, devuelve la transacción existente.',
    {
      replayed: {
        code: 'OK',
        message: CREATED_MESSAGE,
        data: transactionExamples.replayed,
      },
    },
  )
  @ApiEnvelopeError(400, {
    invalidEmail: transactionErrorExamples.invalidEmail,
    invalidQuantity: transactionErrorExamples.invalidQuantity,
    forbiddenField: transactionErrorExamples.forbiddenField,
    invalidIdempotencyKey: transactionErrorExamples.invalidIdempotencyKey,
  })
  @ApiEnvelopeError(404, { productNotFound: transactionErrorExamples.productNotFound })
  @ApiEnvelopeError(409, {
    outOfStock: transactionErrorExamples.outOfStock,
    idempotencyConflict: transactionErrorExamples.idempotencyConflict,
  })
  @ApiEnvelopeError(422, { paymentRejected: transactionErrorExamples.paymentRejected })
  @ApiEnvelopeError(429, { rateLimited: commonErrorExamples.rateLimited })
  @ApiEnvelopeError(500, { internalError: commonErrorExamples.internalError })
  @ApiEnvelopeError(502, {
    providerUnavailable: transactionErrorExamples.providerUnavailable,
    providerMisconfigured: transactionErrorExamples.providerMisconfigured,
  })
  async create(
    @IdempotencyKey() idempotencyKey: string,
    @Body() body: CreateTransactionRequest,
    @Res({ passthrough: true }) res: HttpResponse,
  ): Promise<TransactionResponse> {
    const { transaction, replayed } = unwrapOrThrow(
      await this.createTransaction.execute(body.toInput(idempotencyKey)),
    );
    if (replayed) res.status(200);
    return TransactionResponse.from(transaction);
  }
}
