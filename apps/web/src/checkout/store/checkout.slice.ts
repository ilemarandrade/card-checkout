import {
  createAsyncThunk,
  createSlice,
  type PayloadAction,
  type ThunkAction,
  type UnknownAction,
} from '@reduxjs/toolkit';

import type { RootState } from '@/app/store';
import { ApiError, type SerializedApiError } from '@/shared/api/api-error';
import { detectCardBrand, normalizeCardNumber, parseExpiry } from '@/shared/lib/card';

import { getCheckoutConfig, type CheckoutConfigDto } from '../api/checkout-api';
import {
  tokenizeCard,
  TokenizationError,
  type ProviderIssue,
} from '../api/payment-provider-client';
import type { CardFormValues, DeliveryFormValues } from '../schemas';

export type CheckoutStep = 'PRODUCT' | 'PAYMENT_FORM' | 'SUMMARY' | 'RESULT';
export type ConfigStatus = 'idle' | 'loading' | 'succeeded' | 'failed';
export type TokenizeStatus = 'idle' | 'loading' | 'failed';

export interface CardMeta {
  token: string;
  brand: 'VISA' | 'MASTERCARD';
  last4: string;
  holder: string;
  installments: number;
}

export interface CheckoutState {
  step: CheckoutStep;
  productId: string | null;
  quantity: number;
  customer: { fullName: string; email: string; phone: string } | null;
  delivery: { addressLine: string; city: string; region: string } | null;
  cardMeta: CardMeta | null;
  acceptance: { acceptanceToken: string; personalDataAuthToken: string } | null;
  idempotencyKey: string | null;
  config: CheckoutConfigDto | null;
  configStatus: ConfigStatus;
  configError: SerializedApiError | null;
  tokenizeStatus: TokenizeStatus;
  /** Provider validation error tied to one field; `null` falls back to the generic text. */
  tokenizeError: ProviderIssue | null;
}

const initialState: CheckoutState = {
  step: 'PRODUCT',
  productId: null,
  quantity: 1,
  customer: null,
  delivery: null,
  cardMeta: null,
  acceptance: null,
  idempotencyKey: null,
  config: null,
  configStatus: 'idle',
  configError: null,
  tokenizeStatus: 'idle',
  tokenizeError: null,
};

const createThunk = createAsyncThunk.withTypes<{
  state: RootState;
  rejectValue: SerializedApiError;
}>();

function serialize(error: unknown): SerializedApiError {
  return error instanceof ApiError
    ? error.toSerializable()
    : new ApiError(0, 'No pudimos completar la solicitud.', 'UNKNOWN', null).toSerializable();
}

export const fetchCheckoutConfig = createThunk(
  'checkout/fetchConfig',
  async (_arg: void, { rejectWithValue }) => {
    try {
      return await getCheckoutConfig();
    } catch (error) {
      return rejectWithValue(serialize(error));
    }
  },
  { condition: (_arg, { getState }) => getState().checkout.configStatus !== 'loading' },
);

export interface TokenizeAndSaveArg {
  card: CardFormValues;
  delivery: DeliveryFormValues;
}

interface TokenizeSuccess {
  cardMeta: CardMeta;
  customer: NonNullable<CheckoutState['customer']>;
  delivery: NonNullable<CheckoutState['delivery']>;
  acceptance: NonNullable<CheckoutState['acceptance']>;
}

/**
 * Plain thunk (not `createAsyncThunk`, which copies its argument into `action.meta.arg`):
 * the card number and CVC are used here and never travel in any dispatched action.
 * Resolves to `true` when the card was tokenized and saved.
 */
export function tokenizeAndSave({
  card,
  delivery,
}: TokenizeAndSaveArg): ThunkAction<Promise<boolean>, RootState, unknown, UnknownAction> {
  return async (dispatch, getState) => {
    const state = getState().checkout;
    if (state.tokenizeStatus === 'loading') return false;
    dispatch(tokenizeStarted());
    const { acceptance } = state.config ?? {};
    const expiry = parseExpiry(card.expiry);
    if (!acceptance || !expiry) {
      dispatch(tokenizeFailed(undefined));
      return false;
    }
    try {
      const digits = normalizeCardNumber(card.number);
      const result = await tokenizeCard({
        number: digits,
        cvc: card.cvc,
        expMonth: String(expiry.month).padStart(2, '0'),
        expYear: String(expiry.year2).padStart(2, '0'),
        cardHolder: card.holder.trim(),
      });
      const brand = result.brand.toUpperCase();
      const known = brand === 'VISA' || brand === 'MASTERCARD' ? brand : detectCardBrand(digits);
      if (known === 'UNKNOWN') {
        dispatch(tokenizeFailed(undefined));
        return false;
      }
      const success: TokenizeSuccess = {
        cardMeta: {
          token: result.token,
          brand: known,
          last4: result.last4,
          holder: card.holder.trim(),
          installments: card.installments,
        },
        customer: { fullName: delivery.fullName, email: delivery.email, phone: delivery.phone },
        delivery: {
          addressLine: delivery.addressLine,
          city: delivery.city,
          region: delivery.region,
        },
        acceptance: {
          acceptanceToken: acceptance.acceptanceToken,
          personalDataAuthToken: acceptance.personalDataAuthToken,
        },
      };
      dispatch(tokenizeSucceeded(success));
      return true;
    } catch (error) {
      dispatch(tokenizeFailed(error instanceof TokenizationError ? error.issue : undefined));
      return false;
    }
  };
}

const checkoutSlice = createSlice({
  name: 'checkout',
  initialState,
  reducers: {
    startCheckout(state, { payload }: PayloadAction<{ productId: string; quantity: number }>) {
      state.productId = payload.productId;
      state.quantity = payload.quantity;
      state.idempotencyKey = null;
      state.step = 'PAYMENT_FORM';
      state.tokenizeStatus = 'idle';
    },
    goToStep(state, { payload }: PayloadAction<CheckoutStep>) {
      state.step = payload;
    },
    resetCheckout: () => initialState,
    /** Back to the form; `cardMeta` stays until a new tokenization replaces it. */
    editCheckoutData(state) {
      // The order may change: a kept key would hit IDEMPOTENCY_CONFLICT with a different body.
      state.idempotencyKey = null;
      state.step = 'PAYMENT_FORM';
    },
    setIdempotencyKey(state, { payload }: PayloadAction<string>) {
      state.idempotencyKey = payload;
    },
    clearIdempotencyKey(state) {
      state.idempotencyKey = null;
    },
    tokenizeStarted(state) {
      state.tokenizeStatus = 'loading';
      state.tokenizeError = null;
    },
    tokenizeSucceeded(state, { payload }: PayloadAction<TokenizeSuccess>) {
      state.cardMeta = payload.cardMeta;
      state.customer = payload.customer;
      state.delivery = payload.delivery;
      state.acceptance = payload.acceptance;
      state.tokenizeStatus = 'idle';
      state.idempotencyKey = null;
      state.step = 'SUMMARY';
    },
    tokenizeFailed(state, { payload }: PayloadAction<ProviderIssue | undefined>) {
      state.tokenizeStatus = 'failed';
      state.tokenizeError = payload ?? null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCheckoutConfig.pending, (state) => {
        state.configStatus = 'loading';
      })
      .addCase(fetchCheckoutConfig.fulfilled, (state, { payload }) => {
        state.config = payload;
        state.configStatus = 'succeeded';
        state.configError = null;
      })
      .addCase(fetchCheckoutConfig.rejected, (state, { payload }) => {
        state.configStatus = 'failed';
        state.configError = payload ?? serialize(null);
      });
  },
});

const { tokenizeStarted, tokenizeSucceeded, tokenizeFailed } = checkoutSlice.actions;
export const {
  startCheckout,
  goToStep,
  resetCheckout,
  editCheckoutData,
  setIdempotencyKey,
  clearIdempotencyKey,
} = checkoutSlice.actions;
export const checkoutReducer = checkoutSlice.reducer;

export const selectCheckout = (state: RootState): CheckoutState => state.checkout;
export const selectCheckoutConfig = (state: RootState): CheckoutConfigDto | null =>
  state.checkout.config;
export const selectTokenizeStatus = (state: RootState): TokenizeStatus =>
  state.checkout.tokenizeStatus;
