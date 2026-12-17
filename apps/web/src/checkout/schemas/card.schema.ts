import { z } from 'zod';

import {
  detectCardBrand,
  isValidCvc,
  isValidExpiry,
  isValidLuhn,
  normalizeCardNumber,
  parseExpiry,
} from '@/shared/lib/card';

const REQUIRED = 'Campo obligatorio';
const BRAND_MESSAGE = 'Solo aceptamos VISA y Mastercard';
const NUMBER_MESSAGE = 'Revisa el número de la tarjeta.';

const number = z.string().superRefine((raw, ctx) => {
  const digits = normalizeCardNumber(raw);
  if (digits.length > 0 && detectCardBrand(digits) === 'UNKNOWN') {
    ctx.addIssue({ code: 'custom', message: BRAND_MESSAGE });
    return;
  }
  if (digits.length < 13 || digits.length > 19 || !isValidLuhn(digits)) {
    ctx.addIssue({ code: 'custom', message: NUMBER_MESSAGE });
  }
});

const expiry = z.string().superRefine((raw, ctx) => {
  const parsed = parseExpiry(raw);
  if (!parsed) {
    ctx.addIssue({ code: 'custom', message: REQUIRED });
    return;
  }
  if (!isValidExpiry(parsed.month, parsed.year2, new Date())) {
    ctx.addIssue({ code: 'custom', message: 'La tarjeta está vencida.' });
  }
});

export const cardSchema = z.object({
  number,
  holder: z.string().trim().min(2, REQUIRED).max(60, REQUIRED),
  expiry,
  cvc: z.string().refine(isValidCvc, 'El CVC tiene 3 o 4 dígitos.'),
  installments: z.union([z.literal(1), z.literal(3), z.literal(6), z.literal(12)]),
});

export type CardFormValues = z.infer<typeof cardSchema>;
