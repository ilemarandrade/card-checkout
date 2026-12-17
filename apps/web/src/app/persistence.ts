import { createListenerMiddleware, type UnknownAction } from '@reduxjs/toolkit';

import {
  checkoutReducer,
  resetCheckout,
  type CheckoutState,
} from '@/checkout/store/checkout.slice';
import {
  resetTransaction,
  transactionReducer,
  type TransactionState,
} from '@/transaction/store/transaction.slice';

import type { RootState } from './store';

export const STORAGE_KEY = 'cc:checkout:v1';
const FORMAT_VERSION = 1;

const WHITELIST = [
  'step',
  'productId',
  'quantity',
  'customer',
  'delivery',
  'cardMeta',
  'acceptance',
  'idempotencyKey',
] as const satisfies ReadonlyArray<keyof CheckoutState>;

const TRANSACTION_WHITELIST = [
  'id',
  'status',
  'reference',
  'totalInCents',
  'createdAt',
] as const satisfies ReadonlyArray<keyof TransactionState>;

type PersistedCheckout = Pick<CheckoutState, (typeof WHITELIST)[number]>;
type PersistedTransaction = Pick<TransactionState, (typeof TRANSACTION_WHITELIST)[number]>;

export interface PersistableState {
  checkout: PersistedCheckout;
  transaction: PersistedTransaction;
}

/** Explicit whitelist: card number, CVC and expiry are never part of the state, and neither are config or statuses. */
export function selectPersistable(state: RootState): PersistableState {
  const { checkout, transaction } = state;
  return {
    checkout: {
      step: checkout.step,
      productId: checkout.productId,
      quantity: checkout.quantity,
      customer: checkout.customer,
      delivery: checkout.delivery,
      cardMeta: checkout.cardMeta,
      acceptance: checkout.acceptance,
      idempotencyKey: checkout.idempotencyKey,
    },
    transaction: {
      id: transaction.id,
      status: transaction.status,
      reference: transaction.reference,
      totalInCents: transaction.totalInCents,
      createdAt: transaction.createdAt,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function loadPersistedState(
  storage: Storage = localStorage,
): Partial<RootState> | undefined {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) return undefined;
    const parsed: unknown = JSON.parse(raw);
    if (
      !isRecord(parsed) ||
      parsed.version !== FORMAT_VERSION ||
      !isRecord(parsed.state) ||
      !isRecord(parsed.state.checkout)
    ) {
      storage.removeItem(STORAGE_KEY);
      return undefined;
    }
    const stored = parsed.state.checkout;
    const picked = Object.fromEntries(
      WHITELIST.filter((key) => key in stored).map((key) => [key, stored[key]]),
    );
    const storedTransaction = isRecord(parsed.state.transaction) ? parsed.state.transaction : {};
    const pickedTransaction = Object.fromEntries(
      TRANSACTION_WHITELIST.filter((key) => key in storedTransaction).map((key) => [
        key,
        storedTransaction[key],
      ]),
    );
    return {
      checkout: { ...checkoutReducer(undefined, { type: '@@persistence/init' }), ...picked },
      transaction: {
        ...transactionReducer(undefined, { type: '@@persistence/init' }),
        ...pickedTransaction,
      },
    };
  } catch {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // storage unavailable: nothing to clean.
    }
    return undefined;
  }
}

/** Saves the whitelist after every `checkout/*` or `transaction/*` action; the resets clear the key. */
export function createPersistenceMiddleware(storage: Storage = localStorage) {
  const listener = createListenerMiddleware();
  listener.startListening({
    predicate: (action: UnknownAction) =>
      action.type.startsWith('checkout/') || action.type.startsWith('transaction/'),
    effect: (action, api) => {
      try {
        if (resetCheckout.match(action) || resetTransaction.match(action)) {
          storage.removeItem(STORAGE_KEY);
          return;
        }
        const payload = {
          version: FORMAT_VERSION,
          state: selectPersistable(api.getState() as RootState),
        };
        storage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch {
        // Persistence is best effort (quota, private mode); the app keeps working.
      }
    },
  });
  return listener.middleware;
}
