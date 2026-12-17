export type CardBrand = 'VISA' | 'MASTERCARD' | 'UNKNOWN';

const MAX_CARD_DIGITS = 19;
const VISA = /^4/;
const MASTERCARD = /^(5[1-5]|2(2[2-9][1-9]|2[3-9]\d|[3-6]\d\d|7[01]\d|720))/;

export function normalizeCardNumber(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function isValidLuhn(digits: string): boolean {
  if (!/^\d+$/.test(digits)) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let d = Number(digits[i]);
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

export function detectCardBrand(digits: string): CardBrand {
  if (VISA.test(digits)) return 'VISA';
  if (MASTERCARD.test(digits)) return 'MASTERCARD';
  return 'UNKNOWN';
}

export function formatCardNumber(raw: string): string {
  const digits = normalizeCardNumber(raw).slice(0, MAX_CARD_DIGITS);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function parseExpiry(raw: string): { month: number; year2: number } | null {
  const match = /^(\d{2})\/?(\d{2})$/.exec(raw.trim());
  if (!match) return null;
  const month = Number(match[1]);
  if (month < 1 || month > 12) return null;
  return { month, year2: Number(match[2]) };
}

export function isValidExpiry(month: number, year2: number, now: Date): boolean {
  if (!Number.isInteger(month) || month < 1 || month > 12) return false;
  const lastDay = new Date(Date.UTC(2000 + year2, month, 0, 23, 59, 59, 999));
  return now.getTime() <= lastDay.getTime();
}

export function isValidCvc(cvc: string): boolean {
  return /^\d{3,4}$/.test(cvc);
}

export function normalizeCoMobile(raw: string): string {
  return raw.replace(/\s/g, '');
}

export function isValidCoMobile(raw: string): boolean {
  return /^3\d{9}$/.test(normalizeCoMobile(raw));
}
