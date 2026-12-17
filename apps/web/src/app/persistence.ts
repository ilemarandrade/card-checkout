import { createListenerMiddleware, type UnknownAction } from '@reduxjs/toolkit';

import {
  checkoutReducer,
  resetCheckout,
  type CheckoutState,
} from '@/checkout/store/checkout.slice';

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

type PersistedCheckout = Pick<CheckoutState, (typeof WHITELIST)[number]>;

export interface PersistableState {
  checkout: PersistedCheckout;
}

/** Explicit whitelist: card number, CVC and expiry are never part of the state, and neither are config or statuses. */
export function selectPersistable(state: RootState): PersistableState {
  const { checkout } = state;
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
    return {
      checkout: { ...checkoutReducer(undefined, { type: '@@persistence/init' }), ...picked },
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

/** Saves the whitelist after every `checkout/*` action; `resetCheckout` clears the key. */
export function createPersistenceMiddleware(storage: Storage = localStorage) {
  const listener = createListenerMiddleware();
  listener.startListening({
    predicate: (action: UnknownAction) => action.type.startsWith('checkout/'),
    effect: (action, api) => {
      try {
        if (resetCheckout.match(action)) {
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
