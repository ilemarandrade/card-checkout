import { ApiError } from '@/shared/api/api-error';
import type { ApiResponse } from '@/shared/api/api-response';
import { httpClient } from '@/shared/api/http-client';

export type TransactionStatus = 'PENDING' | 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR';

/** `TransactionView` of the API (amounts in COP cents, `createdAt` in ISO 8601 UTC). */
export interface TransactionDto {
  id: string;
  reference: string;
  status: TransactionStatus;
  productId: string;
  quantity: number;
  installments: number;
  amounts: {
    productInCents: number;
    baseFeeInCents: number;
    deliveryFeeInCents: number;
    totalInCents: number;
  };
  cardBrand: 'VISA' | 'MASTERCARD';
  cardLast4: string;
  customerId: string;
  deliveryId: string | null;
  createdAt: string;
}

/** Body of `POST /transactions` (`CreateTransactionRequest`): provider token and card metadata only, never the number or the CVC. */
export interface CreateTransactionBody {
  productId: string;
  quantity: number;
  customer: { fullName: string; email: string; phone: string };
  delivery: { addressLine: string; city: string; region: string };
  payment: {
    cardToken: string;
    cardBrand: 'VISA' | 'MASTERCARD';
    cardLast4: string;
    cardHolder?: string;
    installments: number;
    acceptanceToken: string;
    personalDataAuthToken: string;
  };
}

export type CreateTransactionResult =
  | { kind: 'created' | 'replayed'; transaction: TransactionDto }
  | { kind: 'pending-unknown'; transactionId: string }
  | { kind: 'rejected'; transactionId: string };

export async function createTransaction(
  body: CreateTransactionBody,
  idempotencyKey: string,
): Promise<CreateTransactionResult> {
  try {
    const response = await httpClient.post<ApiResponse<TransactionDto>>('/transactions', body, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
    return {
      kind: response.status === 200 ? 'replayed' : 'created',
      transaction: response.data.data,
    };
  } catch (error) {
    if (error instanceof ApiError && error.transactionId !== null) {
      if (error.status === 502)
        return { kind: 'pending-unknown', transactionId: error.transactionId };
      if (error.status === 422) return { kind: 'rejected', transactionId: error.transactionId };
    }
    throw error;
  }
}

export async function getTransaction(id: string): Promise<TransactionDto> {
  const response = await httpClient.get<ApiResponse<TransactionDto>>(
    `/transactions/${encodeURIComponent(id)}`,
  );
  return response.data.data;
}
