import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { FormProvider, useForm } from 'react-hook-form';

import { cardSchema, deliverySchema } from '@/checkout/schemas';
import type { CardFormValues, DeliveryFormValues } from '@/checkout/schemas';

export type CheckoutFormValues = CardFormValues & DeliveryFormValues;

export const emptyCheckoutValues: CheckoutFormValues = {
  number: '',
  holder: '',
  expiry: '',
  cvc: '',
  installments: 1,
  fullName: '',
  email: '',
  phone: '',
  addressLine: '',
  city: '',
  region: '',
  acceptTerms: false,
};

export interface FormHarnessProps {
  values?: Partial<CheckoutFormValues>;
  /** Runs validation on mount so stories can show every error at once. */
  validateOnMount?: boolean;
  children: ReactNode;
}

/** Mirrors the parent form of the payment screen so organisms can be shown and tested alone. */
export function FormHarness({ values, validateOnMount = false, children }: FormHarnessProps) {
  const methods = useForm<CheckoutFormValues>({
    resolver: zodResolver(cardSchema.and(deliverySchema)),
    mode: 'onTouched',
    defaultValues: { ...emptyCheckoutValues, ...values },
  });
  const { trigger } = methods;

  useEffect(() => {
    if (validateOnMount) void trigger();
  }, [validateOnMount, trigger]);

  return <FormProvider {...methods}>{children}</FormProvider>;
}
