import {
  detectCardBrand,
  formatCardNumber,
  isValidCoMobile,
  isValidCvc,
  isValidExpiry,
  isValidLuhn,
  normalizeCardNumber,
  normalizeCoMobile,
  parseExpiry,
} from './card';

describe('normalizeCardNumber', () => {
  it('keeps only digits', () => {
    expect(normalizeCardNumber('4242-4242 4242 4242')).toBe('4242424242424242');
  });
});

describe('isValidLuhn', () => {
  it('accepts a valid number', () => {
    expect(isValidLuhn('4242424242424242')).toBe(true);
  });
  it('rejects an invalid number', () => {
    expect(isValidLuhn('4242424242424241')).toBe(false);
  });
  it('rejects empty and non-digit input', () => {
    expect(isValidLuhn('')).toBe(false);
    expect(isValidLuhn('42a2')).toBe(false);
  });
});

describe('detectCardBrand', () => {
  it('detects MASTERCARD', () => {
    expect(detectCardBrand('5555555555554444')).toBe('MASTERCARD');
    expect(detectCardBrand('2223000048400011')).toBe('MASTERCARD');
  });
  it('detects VISA', () => {
    expect(detectCardBrand('4111111111111111')).toBe('VISA');
  });
  it('returns UNKNOWN otherwise', () => {
    expect(detectCardBrand('378282246310005')).toBe('UNKNOWN');
    expect(detectCardBrand('')).toBe('UNKNOWN');
  });
});

describe('formatCardNumber', () => {
  it('groups digits by four', () => {
    expect(formatCardNumber('42424242')).toBe('4242 4242');
  });
  it('cuts at 19 digits', () => {
    expect(formatCardNumber('1'.repeat(25))).toBe('1111 1111 1111 1111 111');
  });
});

describe('parseExpiry', () => {
  it('parses MM/AA and MMAA', () => {
    expect(parseExpiry('12/26')).toEqual({ month: 12, year2: 26 });
    expect(parseExpiry('1226')).toEqual({ month: 12, year2: 26 });
  });
  it('returns null for invalid input', () => {
    expect(parseExpiry('13/26')).toBeNull();
    expect(parseExpiry('ab')).toBeNull();
    expect(parseExpiry('00/26')).toBeNull();
  });
});

describe('isValidExpiry', () => {
  it('is valid through the last day of the month', () => {
    expect(isValidExpiry(12, 26, new Date('2026-12-31'))).toBe(true);
  });
  it('is invalid for past months', () => {
    expect(isValidExpiry(11, 26, new Date('2026-12-01'))).toBe(false);
  });
  it('rejects months out of range', () => {
    expect(isValidExpiry(0, 26, new Date('2026-12-01'))).toBe(false);
    expect(isValidExpiry(13, 26, new Date('2026-12-01'))).toBe(false);
  });
});

describe('isValidCvc', () => {
  it('accepts 3 or 4 digits', () => {
    expect(isValidCvc('123')).toBe(true);
    expect(isValidCvc('1234')).toBe(true);
  });
  it('rejects other input', () => {
    expect(isValidCvc('12')).toBe(false);
    expect(isValidCvc('12a')).toBe(false);
  });
});

describe('Colombian mobile', () => {
  it('validates 10 digits starting with 3, ignoring spaces', () => {
    expect(isValidCoMobile('300 123 4567')).toBe(true);
    expect(isValidCoMobile('2001234567')).toBe(false);
    expect(isValidCoMobile('30012345')).toBe(false);
  });
  it('normalizes by removing spaces', () => {
    expect(normalizeCoMobile('300 123 4567')).toBe('3001234567');
  });
});
