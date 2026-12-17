import { combineReducers, configureStore } from '@reduxjs/toolkit';

import { catalogReducer } from '@/catalog/store/catalog.slice';
import { checkoutReducer } from '@/checkout/store/checkout.slice';

const rootReducer = combineReducers({ catalog: catalogReducer, checkout: checkoutReducer });

export type RootState = ReturnType<typeof rootReducer>;

export function createAppStore(preloadedState?: Partial<RootState>) {
  return configureStore({ reducer: rootReducer, preloadedState });
}

export type AppStore = ReturnType<typeof createAppStore>;
export type AppDispatch = AppStore['dispatch'];
