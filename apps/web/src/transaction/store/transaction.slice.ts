import {
  createSlice,
  type PayloadAction,
  type ThunkAction,
  type UnknownAction,
} from '@reduxjs/toolkit';

import type { RootState } from '@/app/store';
import { selectProductById } from '@/catalog';
import {
  clearIdempotencyKey,
  goToStep,
  resetCheckout,
  selectCheckout,
  selectCheckoutConfig,
  setIdempotencyKey,
} from '@/checkout';
import { ApiError, type SerializedApiError } from '@/shared/api/api-error';
import { newUuid } from '@/shared/lib/uuid';

import {
  createTransaction,
  type CreateTransactionBody,
  type TransactionStatus,
} from '../api/transaction-api';

export interface TransactionState {
  id: string | null;
  status: TransactionStatus | 'IDLE';
  reference: string | null;
  error: SerializedApiError | null;
  submitting: boolean;
}

const initialState: TransactionState = {
  id: null,
  status: 'IDLE',
  reference: null,
  error: null,
  submitting: false,
};

interface Resolved {
  id: string;
  status: TransactionStatus;
  reference: string | null;
}

function serialize(error: unknown): SerializedApiError {
  return error instanceof ApiError
    ? error.toSerializable()
    : new ApiError(0, 'No pudimos completar la solicitud.', 'UNKNOWN', null).toSerializable();
}

const transactionSlice = createSlice({
  name: 'transaction',
  initialState,
  reducers: {
    submitStarted(state) {
      state.submitting = true;
      state.error = null;
    },
    submitResolved(state, { payload }: PayloadAction<Resolved>) {
      state.submitting = false;
      state.error = null;
      state.id = payload.id;
      state.status = payload.status;
      state.reference = payload.reference;
    },
    submitFailed(state, { payload }: PayloadAction<SerializedApiError>) {
      state.submitting = false;
      state.error = payload;
    },
    resetTransaction: () => initialState,
  },
  extraReducers: (builder) => {
    builder.addCase(resetCheckout, () => initialState);
  },
});

const { submitStarted, submitResolved, submitFailed } = transactionSlice.actions;
export const { resetTransaction } = transactionSlice.actions;
export const transactionReducer = transactionSlice.reducer;

/**
 * Plain thunk (not `createAsyncThunk`, whose argument would end in `action.meta.arg`).
 * The `Idempotency-Key` is created once and kept across retryable errors, so a retry
 * never charges twice; it is cleared only when the API gave a definite answer.
 */
export type SubmitOutcome = 'submitted' | 'skipped' | 'error' | 'out-of-stock';

export function submitPayment(): ThunkAction<
  Promise<SubmitOutcome>,
  RootState,
  unknown,
  UnknownAction
> {
  return async (dispatch, getState) => {
    const state = getState();
    if (state.transaction.submitting) return 'skipped';
    const checkout = selectCheckout(state);
    const { productId, customer, delivery, cardMeta, acceptance } = checkout;
    const product = productId === null ? undefined : selectProductById(state, productId);
    if (!productId || !product || !customer || !delivery || !cardMeta || !acceptance) {
      dispatch(
        submitFailed(
          new ApiError(
            0,
            'Faltan datos para completar el pago.',
            'INCOMPLETE_CHECKOUT',
            null,
          ).toSerializable(),
        ),
      );
      return 'error';
    }
    let key = checkout.idempotencyKey;
    if (key === null) {
      key = newUuid();
      dispatch(setIdempotencyKey(key));
    }
    const body: CreateTransactionBody = {
      productId,
      quantity: checkout.quantity,
      customer: {
        fullName: customer.fullName,
        email: customer.email,
        phone: customer.phone,
      },
      delivery: {
        addressLine: delivery.addressLine,
        city: delivery.city,
        region: delivery.region,
      },
      payment: {
        cardToken: cardMeta.token,
        cardBrand: cardMeta.brand,
        cardLast4: cardMeta.last4,
        cardHolder: cardMeta.holder,
        installments: cardMeta.installments,
        acceptanceToken: acceptance.acceptanceToken,
        personalDataAuthToken: acceptance.personalDataAuthToken,
      },
    };
    dispatch(submitStarted());
    try {
      const result = await createTransaction(body, key);
      const resolved: Resolved =
        'transaction' in result
          ? {
              id: result.transaction.id,
              status: result.transaction.status,
              reference: result.transaction.reference,
            }
          : {
              id: result.transactionId,
              status: result.kind === 'rejected' ? 'ERROR' : 'PENDING',
              reference: null,
            };
      dispatch(submitResolved(resolved));
      dispatch(clearIdempotencyKey());
      dispatch(goToStep('RESULT'));
      return 'submitted';
    } catch (error) {
      dispatch(submitFailed(serialize(error)));
      return error instanceof ApiError && error.code === 'OUT_OF_STOCK' ? 'out-of-stock' : 'error';
    }
  };
}

export const selectTransaction = (state: RootState): TransactionState => state.transaction;

/** Card saved, product and config known, and no payment in flight. */
export function selectCanPay(state: RootState): boolean {
  const { productId, cardMeta } = selectCheckout(state);
  return (
    cardMeta !== null &&
    selectCheckoutConfig(state) !== null &&
    productId !== null &&
    selectProductById(state, productId) !== undefined &&
    !state.transaction.submitting
  );
}
