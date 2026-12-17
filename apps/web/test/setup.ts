import '@testing-library/jest-dom';

import { randomUUID } from 'node:crypto';

// jsdom does not implement crypto.randomUUID.
if (typeof globalThis.crypto?.randomUUID !== 'function') {
  Object.defineProperty(globalThis.crypto, 'randomUUID', { value: randomUUID, configurable: true });
}

// Stores persist to localStorage; keep specs isolated from one another.
afterEach(() => {
  globalThis.localStorage?.clear();
});
