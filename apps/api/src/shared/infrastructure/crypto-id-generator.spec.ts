import { CryptoIdGenerator } from './crypto-id-generator';

describe('CryptoIdGenerator', () => {
  it('returns distinct v4 uuids', () => {
    const generator = new CryptoIdGenerator();
    const a = generator.uuid();
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(generator.uuid()).not.toBe(a);
  });
});
