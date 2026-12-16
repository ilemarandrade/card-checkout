import { resolveDatabaseUrl } from './database-url';

const parts: NodeJS.ProcessEnv = {
  DB_HOST: 'host',
  DB_NAME: 'card_checkout',
  DB_USERNAME: 'user',
  DB_PASSWORD: 'p@ss:w/rd',
};

describe('resolveDatabaseUrl', () => {
  it('returns DATABASE_URL unchanged when present', () => {
    expect(resolveDatabaseUrl({ DATABASE_URL: 'postgres://a:b@c:1/d', ...parts })).toBe(
      'postgres://a:b@c:1/d',
    );
  });

  it('builds the url from parts, encoding credentials and requiring ssl', () => {
    expect(resolveDatabaseUrl(parts)).toBe(
      'postgresql://user:p%40ss%3Aw%2Frd@host:5432/card_checkout?sslmode=require',
    );
  });

  it('honors a custom port', () => {
    expect(resolveDatabaseUrl({ ...parts, DB_PORT: '6543' })).toContain('@host:6543/');
  });

  it('omits sslmode when DB_SSL is false', () => {
    expect(resolveDatabaseUrl({ ...parts, DB_SSL: 'false' })).toBe(
      'postgresql://user:p%40ss%3Aw%2Frd@host:5432/card_checkout',
    );
  });

  it('lists only variable names when data is missing', () => {
    const { DB_HOST: _omit, ...rest } = parts;
    void _omit;
    expect(() => resolveDatabaseUrl(rest)).toThrow(/DB_HOST/);
    expect(() => resolveDatabaseUrl(rest)).not.toThrow(/p@ss/);
  });
});
