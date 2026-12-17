import { combineReducers, configureStore } from '@reduxjs/toolkit';

import { createPersistenceMiddleware } from '@/app/persistence';
import { catalogReducer } from '@/catalog/store/catalog.slice';
import { checkoutReducer } from '@/checkout/store/checkout.slice';
import { transactionReducer } from '@/transaction/store/transaction.slice';

const rootReducer = combineReducers({
  catalog: catalogReducer,
  checkout: checkoutReducer,
  transaction: transactionReducer,
});

export type RootState = ReturnType<typeof rootReducer>;

export function createAppStore(preloadedState?: Partial<RootState>) {
  return configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().prepend(createPersistenceMiddleware()),
  });
}

export type AppStore = ReturnType<typeof createAppStore>;
export type AppDispatch = AppStore['dispatch'];
