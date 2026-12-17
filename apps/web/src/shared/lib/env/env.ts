/** The only place that reads `import.meta.env`. */
export const env = {
  paymentProviderUrl: import.meta.env.VITE_PAYMENT_PROVIDER_URL as string,
  paymentProviderPublicKey: import.meta.env.VITE_PAYMENT_PROVIDER_PUBLIC_KEY as string,
};
