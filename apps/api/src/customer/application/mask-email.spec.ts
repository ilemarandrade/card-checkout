import { maskEmail } from './mask-email';

describe('maskEmail', () => {
  it('keeps the first character and the domain', () => {
    expect(maskEmail('ana@mail.com')).toBe('a**@mail.com');
  });

  it('hides the length of the local part', () => {
    expect(maskEmail('anastasia.perez@mail.com')).toBe('a**@mail.com');
    expect(maskEmail('a@mail.com')).toBe('a**@mail.com');
  });

  it('masks entirely an address without a usable shape', () => {
    expect(maskEmail('nope')).toBe('***');
    expect(maskEmail('@mail.com')).toBe('***');
  });
});
