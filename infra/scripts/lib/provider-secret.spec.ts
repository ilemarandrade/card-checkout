import { buildProviderSecret } from './provider-secret';

const env = {
  PAYMENT_PROVIDER_PUBLIC_KEY: 'pub-value',
  PAYMENT_PROVIDER_PRIVATE_KEY: 'priv-value',
  PAYMENT_PROVIDER_INTEGRITY_SECRET: 'integ-value',
  PAYMENT_PROVIDER_API_URL: 'https://api.example.test',
};

describe('buildProviderSecret', () => {
  it('returns the four fields', () => {
    expect(buildProviderSecret(env)).toEqual({
      publicKey: 'pub-value',
      privateKey: 'priv-value',
      integritySecret: 'integ-value',
      apiUrl: 'https://api.example.test',
    });
  });

  it('names only the missing variable, never other values', () => {
    const rest: Record<string, string> = { ...env };
    delete rest['PAYMENT_PROVIDER_PRIVATE_KEY'];
    let message = '';
    try {
      buildProviderSecret(rest);
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain('PAYMENT_PROVIDER_PRIVATE_KEY');
    expect(message).not.toMatch(/pub-value|integ-value|api\.example/);
  });

  it('rejects a non-https apiUrl', () => {
    expect(() =>
      buildProviderSecret({ ...env, PAYMENT_PROVIDER_API_URL: 'http://x.test' }),
    ).toThrow('PAYMENT_PROVIDER_API_URL');
  });
});
