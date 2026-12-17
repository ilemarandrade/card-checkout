import { z } from 'zod';

import { isValidCoMobile } from '@/shared/lib/card';

const REQUIRED = 'Campo obligatorio';
const text = z.string().trim().min(2, REQUIRED).max(120, REQUIRED);

export const deliverySchema = z.object({
  fullName: text,
  email: z.email({ error: 'Email inválido' }),
  phone: z.string().refine(isValidCoMobile, 'Celular inválido'),
  addressLine: text,
  city: text,
  region: text,
  acceptTerms: z.literal(true, { error: REQUIRED }),
});

export type DeliveryFormValues = z.infer<typeof deliverySchema>;
