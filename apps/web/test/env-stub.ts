// Jest cannot parse `import.meta`, so tests resolve `@/shared/lib/env` to this stub.
export const env = {
  paymentProviderUrl: 'https://provider.test/v1',
  paymentProviderPublicKey: 'pub_test',
};
