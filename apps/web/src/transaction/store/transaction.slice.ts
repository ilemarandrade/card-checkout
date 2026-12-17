import {
  createSlice,
  type PayloadAction,
  type ThunkAction,
  type UnknownAction,
} from '@reduxjs/toolkit';

import type { RootState } from '@/app/store';
import { fetchProducts, selectProductById, showPurchaseToast } from '@/catalog';
import {
  clearIdempotencyKey,
  editCheckoutData,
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
  getTransaction,
  type CreateTransactionBody,
  type TransactionStatus,
} from '../api/transaction-api';

export interface TransactionState {
  id: string | null;
  status: TransactionStatus | 'IDLE';
  reference: string | null;
  error: SerializedApiError | null;
  submitting: boolean;
  /** Total in COP cents, known once the API answered. */
  totalInCents: number | null;
  /** ISO 8601 UTC. */
  createdAt: string | null;
  /** A polling loop is running (not persisted). */
  polling: boolean;
  /** Gave up after 60 s without a final status. */
  pollingTimedOut: boolean;
}

const initialState: TransactionState = {
  id: null,
  status: 'IDLE',
  reference: null,
  error: null,
  submitting: false,
  totalInCents: null,
  createdAt: null,
  polling: false,
  pollingTimedOut: false,
};

interface Resolved {
  id: string;
  status: TransactionStatus;
  reference: string | null;
  totalInCents?: number;
  createdAt?: string;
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
      state.totalInCents = payload.totalInCents ?? null;
      state.createdAt = payload.createdAt ?? null;
      state.polling = false;
      state.pollingTimedOut = false;
    },
    pollStarted(state) {
      state.polling = true;
      state.pollingTimedOut = false;
    },
    pollFetched(state, { payload }: PayloadAction<Required<Resolved>>) {
      state.status = payload.status;
      state.reference = payload.reference;
      state.totalInCents = payload.totalInCents;
      state.createdAt = payload.createdAt;
    },
    pollFinished(state, { payload }: PayloadAction<{ timedOut: boolean }>) {
      state.polling = false;
      state.pollingTimedOut = payload.timedOut;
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

const { submitStarted, submitResolved, submitFailed, pollStarted, pollFetched, pollFinished } =
  transactionSlice.actions;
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
              totalInCents: result.transaction.amounts.totalInCents,
              createdAt: result.transaction.createdAt,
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

const POLL_INTERVAL_MS = 2_000;
const POLL_TIMEOUT_MS = 60_000;
const FINAL_STATUSES: ReadonlySet<TransactionStatus | 'IDLE'> = new Set([
  'APPROVED',
  'DECLINED',
  'VOIDED',
  'ERROR',
]);

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Asks for the transaction every 2 s until a final status or 60 s (`pollingTimedOut`).
 * A failed request is retried on the next cycle. The loop ends silently when the
 * transaction in the store is no longer `id` (reset or replaced).
 */
export function pollTransaction(
  id: string,
): ThunkAction<Promise<void>, RootState, unknown, UnknownAction> {
  return async (dispatch, getState) => {
    const current = () => getState().transaction;
    if (current().id !== id || current().polling) return;
    dispatch(pollStarted());
    const startedAt = Date.now();
    for (;;) {
      try {
        const view = await getTransaction(id);
        if (current().id !== id) return;
        dispatch(
          pollFetched({
            id,
            status: view.status,
            reference: view.reference,
            totalInCents: view.amounts.totalInCents,
            createdAt: view.createdAt,
          }),
        );
        if (FINAL_STATUSES.has(view.status)) {
          dispatch(pollFinished({ timedOut: false }));
          return;
        }
      } catch {
        // Network or server error: the next cycle tries again.
        if (current().id !== id) return;
      }
      if (Date.now() - startedAt >= POLL_TIMEOUT_MS) {
        dispatch(pollFinished({ timedOut: true }));
        return;
      }
      await wait(POLL_INTERVAL_MS);
      if (current().id !== id) return;
    }
  };
}

/**
 * Leaves the result screen: remembers an approved purchase for the toast, empties the
 * checkout (which also clears the persisted copy and the transaction) and reloads the
 * first page of products so the stock is up to date.
 */
export function backToProduct(): ThunkAction<Promise<void>, RootState, unknown, UnknownAction> {
  return async (dispatch, getState) => {
    const approved = getState().transaction.status === 'APPROVED';
    dispatch(resetCheckout());
    if (approved) dispatch(showPurchaseToast());
    await dispatch(fetchProducts());
  };
}

/** Declined or failed: drop the transaction and edit the card again (the card data stays). */
export function chooseAnotherCard(): ThunkAction<void, RootState, unknown, UnknownAction> {
  return (dispatch) => {
    dispatch(resetTransaction());
    dispatch(editCheckoutData());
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
