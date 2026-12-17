import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { RootState } from '@/app/store';
import { ApiError, type SerializedApiError } from '@/shared/api/api-error';
import { detectCardBrand, normalizeCardNumber, parseExpiry } from '@/shared/lib/card';

import { getCheckoutConfig, type CheckoutConfigDto } from '../api/checkout-api';
import { tokenizeCard } from '../api/payment-provider-client';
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

/** Tokenizes the card; the number and CVC are used here and never reach the store. */
export const tokenizeAndSave = createThunk(
  'checkout/tokenizeAndSave',
  async ({ card, delivery }: TokenizeAndSaveArg, { getState, rejectWithValue }) => {
    const { acceptance } = getState().checkout.config ?? {};
    const expiry = parseExpiry(card.expiry);
    if (!acceptance || !expiry) return rejectWithValue(serialize(null));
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
      if (known === 'UNKNOWN') return rejectWithValue(serialize(null));
      const cardMeta: CardMeta = {
        token: result.token,
        brand: known,
        last4: result.last4,
        holder: card.holder.trim(),
        installments: card.installments,
      };
      return {
        cardMeta,
        customer: {
          fullName: delivery.fullName,
          email: delivery.email,
          phone: delivery.phone,
        },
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
    } catch (error) {
      return rejectWithValue(serialize(error));
    }
  },
  { condition: (_arg, { getState }) => getState().checkout.tokenizeStatus !== 'loading' },
);

const checkoutSlice = createSlice({
  name: 'checkout',
  initialState,
  reducers: {
    startCheckout(state, { payload }: PayloadAction<{ productId: string; quantity: number }>) {
      state.productId = payload.productId;
      state.quantity = payload.quantity;
      state.step = 'PAYMENT_FORM';
    },
    goToStep(state, { payload }: PayloadAction<CheckoutStep>) {
      state.step = payload;
    },
    resetCheckout: () => initialState,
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
      })
      .addCase(tokenizeAndSave.pending, (state) => {
        state.tokenizeStatus = 'loading';
      })
      .addCase(tokenizeAndSave.fulfilled, (state, { payload }) => {
        state.cardMeta = payload.cardMeta;
        state.customer = payload.customer;
        state.delivery = payload.delivery;
        state.acceptance = payload.acceptance;
        state.tokenizeStatus = 'idle';
        state.step = 'SUMMARY';
      })
      .addCase(tokenizeAndSave.rejected, (state) => {
        state.tokenizeStatus = 'failed';
      });
  },
});

export const { startCheckout, goToStep, resetCheckout } = checkoutSlice.actions;
export const checkoutReducer = checkoutSlice.reducer;

export const selectCheckout = (state: RootState): CheckoutState => state.checkout;
export const selectCheckoutConfig = (state: RootState): CheckoutConfigDto | null =>
  state.checkout.config;
export const selectTokenizeStatus = (state: RootState): TokenizeStatus =>
  state.checkout.tokenizeStatus;
