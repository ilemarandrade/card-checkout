export interface ProviderSecret {
  publicKey: string;
  privateKey: string;
  integritySecret: string;
  apiUrl: string;
}

const FIELDS = {
  publicKey: 'PAYMENT_PROVIDER_PUBLIC_KEY',
  privateKey: 'PAYMENT_PROVIDER_PRIVATE_KEY',
  integritySecret: 'PAYMENT_PROVIDER_INTEGRITY_SECRET',
  apiUrl: 'PAYMENT_PROVIDER_API_URL',
} as const;

/** Builds the secret payload; errors name only variables, never values. */
export function buildProviderSecret(env: Record<string, string | undefined>): ProviderSecret {
  const secret = {} as ProviderSecret;
  for (const [field, variable] of Object.entries(FIELDS) as [keyof ProviderSecret, string][]) {
    const value = env[variable]?.trim();
    if (!value) {
      throw new Error(`Missing required environment variable ${variable}`);
    }
    secret[field] = value;
  }
  if (!secret.apiUrl.startsWith('https://')) {
    throw new Error(`${FIELDS.apiUrl} must be an https URL`);
  }
  return secret;
}
