import { parseEnv } from './env';

const validEnv: NodeJS.ProcessEnv = {
  DATABASE_URL: 'postgres://u:p@localhost:5432/db',
  CORS_ORIGIN: 'http://localhost:5173',
  PAYMENT_PROVIDER_API_URL: 'https://sandbox.example.test',
  PAYMENT_PROVIDER_PUBLIC_KEY: 'pub_test',
  PAYMENT_PROVIDER_PRIVATE_KEY: 'prv_test',
  PAYMENT_PROVIDER_INTEGRITY_SECRET: 'integrity_test',
};

describe('parseEnv', () => {
  it('lists the missing variable names', () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
    expect(() => parseEnv({})).toThrow(/PAYMENT_PROVIDER_PRIVATE_KEY/);
  });

  it('never leaks values in the error message', () => {
    const raw: NodeJS.ProcessEnv = {
      ...validEnv,
      PAYMENT_PROVIDER_PRIVATE_KEY: 'secret-value-123',
    };
    delete raw.DATABASE_URL;
    expect(() => parseEnv(raw)).toThrow(/DATABASE_URL/);
    expect(() => parseEnv(raw)).not.toThrow(/secret-value-123/);
  });

  it('applies defaults to a valid environment', () => {
    const config = parseEnv(validEnv);
    expect(config.baseFeeInCents).toBe(300000);
    expect(config.deliveryFeeInCents).toBe(1000000);
    expect(config.port).toBe(3000);
    expect(config.paymentProvider.timeoutMs).toBe(8000);
    expect(config.paymentProvider.privateKey).toBe('prv_test');
  });

  it('honors explicit values', () => {
    const config = parseEnv({ ...validEnv, PORT: '4000', PAYMENT_PROVIDER_TIMEOUT_MS: '1500' });
    expect(config.port).toBe(4000);
    expect(config.paymentProvider.timeoutMs).toBe(1500);
  });

  it('builds the database url from DB_* parts', () => {
    const raw: NodeJS.ProcessEnv = {
      ...validEnv,
      DB_HOST: 'h',
      DB_NAME: 'n',
      DB_USERNAME: 'u',
      DB_PASSWORD: 'p',
      DB_SSL: 'false',
    };
    delete raw.DATABASE_URL;
    expect(parseEnv(raw).databaseUrl).toBe('postgresql://u:p@h:5432/n');
  });

  it('defaults trustProxyHops to 1 and honors TRUST_PROXY_HOPS', () => {
    expect(parseEnv(validEnv).trustProxyHops).toBe(1);
    expect(parseEnv({ ...validEnv, TRUST_PROXY_HOPS: '2' }).trustProxyHops).toBe(2);
    expect(parseEnv({ ...validEnv, TRUST_PROXY_HOPS: '0' }).trustProxyHops).toBe(0);
  });
});
