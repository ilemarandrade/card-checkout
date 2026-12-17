import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import type { RootState } from '@/app/store';
import { ApiError, type SerializedApiError } from '@/shared/api/api-error';
import type { Pagination } from '@/shared/api/api-response';

import { getProduct, getProducts, type ProductDto } from '../api/catalog-api';

export type CatalogStatus = 'idle' | 'loading' | 'loadingMore' | 'succeeded' | 'failed';

export interface CatalogState {
  items: ProductDto[];
  pagination: Pagination | null;
  status: CatalogStatus;
  error: SerializedApiError | null;
  /** Set after an approved purchase so the product screen can thank the buyer. */
  purchaseToast: boolean;
}

const initialState: CatalogState = {
  items: [],
  pagination: null,
  status: 'idle',
  error: null,
  purchaseToast: false,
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

const isBusy = (state: RootState): boolean =>
  state.catalog.status === 'loading' || state.catalog.status === 'loadingMore';

export const fetchProducts = createThunk(
  'catalog/fetchProducts',
  async (_arg: void, { rejectWithValue }) => {
    try {
      return await getProducts(1);
    } catch (error) {
      return rejectWithValue(serialize(error));
    }
  },
  { condition: (_arg, { getState }) => !isBusy(getState()) },
);

export const fetchMoreProducts = createThunk(
  'catalog/fetchMoreProducts',
  async (_arg: void, { getState, rejectWithValue }) => {
    const page = (getState().catalog.pagination?.page ?? 0) + 1;
    try {
      return await getProducts(page);
    } catch (error) {
      return rejectWithValue(serialize(error));
    }
  },
  {
    condition: (_arg, { getState }) =>
      !isBusy(getState()) && getState().catalog.pagination?.hasNext === true,
  },
);

export const fetchProductById = createThunk(
  'catalog/fetchProductById',
  async (id: string, { rejectWithValue }) => {
    try {
      return await getProduct(id);
    } catch (error) {
      return rejectWithValue(serialize(error));
    }
  },
);

const catalogSlice = createSlice({
  name: 'catalog',
  initialState,
  reducers: {
    showPurchaseToast(state) {
      state.purchaseToast = true;
    },
    dismissPurchaseToast(state) {
      state.purchaseToast = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchProducts.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(fetchProducts.fulfilled, (state, { payload }) => {
        state.items = payload.items;
        state.pagination = payload.pagination;
        state.status = 'succeeded';
        state.error = null;
      })
      .addCase(fetchProducts.rejected, (state, { payload }) => {
        state.status = 'failed';
        state.error = payload ?? serialize(null);
      })
      .addCase(fetchProductById.fulfilled, (state, { payload }) => {
        const index = state.items.findIndex((item) => item.id === payload.id);
        if (index === -1) state.items.push(payload);
        else state.items[index] = payload;
      })
      .addCase(fetchMoreProducts.pending, (state) => {
        state.status = 'loadingMore';
      })
      .addCase(fetchMoreProducts.fulfilled, (state, { payload }) => {
        const known = new Set(state.items.map((item) => item.id));
        state.items.push(...payload.items.filter((item) => !known.has(item.id)));
        state.pagination = payload.pagination;
        state.status = 'succeeded';
        state.error = null;
      })
      .addCase(fetchMoreProducts.rejected, (state, { payload }) => {
        state.status = 'failed';
        state.error = payload ?? serialize(null);
      });
  },
});

export const { showPurchaseToast, dismissPurchaseToast } = catalogSlice.actions;
export const catalogReducer = catalogSlice.reducer;

export const selectProducts = (state: RootState): ProductDto[] => state.catalog.items;
export const selectCatalogStatus = (state: RootState): CatalogStatus => state.catalog.status;
export const selectCatalogError = (state: RootState): SerializedApiError | null =>
  state.catalog.error;
export const selectHasMoreProducts = (state: RootState): boolean =>
  state.catalog.pagination?.hasNext === true;
export const selectProductById = (state: RootState, id: string): ProductDto | undefined =>
  state.catalog.items.find((item) => item.id === id);
export const selectPurchaseToast = (state: RootState): boolean => state.catalog.purchaseToast;
