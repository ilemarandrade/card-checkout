import { z } from 'zod';

import { resolveDatabaseUrl } from './database-url';

export const APP_CONFIG = Symbol('APP_CONFIG');

export interface AppConfig {
  port: number;
  databaseUrl: string;
  corsOrigin: string;
  trustProxyHops: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  paymentProvider: {
    apiUrl: string;
    publicKey: string;
    privateKey: string;
    integritySecret: string;
    timeoutMs: number;
  };
}

const required = z.string().min(1);
const int = z.coerce.number().int().nonnegative();

const envSchema = z.object({
  PORT: int.default(3000),
  DATABASE_URL: required,
  CORS_ORIGIN: required,
  TRUST_PROXY_HOPS: int.default(1),
  BASE_FEE_IN_CENTS: int.default(300000),
  DELIVERY_FEE_IN_CENTS: int.default(1000000),
  PAYMENT_PROVIDER_API_URL: required,
  PAYMENT_PROVIDER_PUBLIC_KEY: required,
  PAYMENT_PROVIDER_PRIVATE_KEY: required,
  PAYMENT_PROVIDER_INTEGRITY_SECRET: required,
  PAYMENT_PROVIDER_TIMEOUT_MS: int.default(8000),
});

function withDatabaseUrl(raw: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  try {
    return { ...raw, DATABASE_URL: resolveDatabaseUrl(raw) };
  } catch {
    return raw;
  }
}

/** Validates the environment. On failure the error lists variable names only, never values. */
export function parseEnv(raw: NodeJS.ProcessEnv): AppConfig {
  const result = envSchema.safeParse(withDatabaseUrl(raw));
  if (!result.success) {
    const names = [...new Set(result.error.issues.map((issue) => String(issue.path[0])))];
    throw new Error(`Invalid environment configuration: ${names.join(', ')}`);
  }
  const env = result.data;
  return {
    port: env.PORT,
    databaseUrl: env.DATABASE_URL,
    corsOrigin: env.CORS_ORIGIN,
    trustProxyHops: env.TRUST_PROXY_HOPS,
    baseFeeInCents: env.BASE_FEE_IN_CENTS,
    deliveryFeeInCents: env.DELIVERY_FEE_IN_CENTS,
    paymentProvider: {
      apiUrl: env.PAYMENT_PROVIDER_API_URL,
      publicKey: env.PAYMENT_PROVIDER_PUBLIC_KEY,
      privateKey: env.PAYMENT_PROVIDER_PRIVATE_KEY,
      integritySecret: env.PAYMENT_PROVIDER_INTEGRITY_SECRET,
      timeoutMs: env.PAYMENT_PROVIDER_TIMEOUT_MS,
    },
  };
}
