import { Controller, useFormContext } from 'react-hook-form';

import type { CardFormValues } from '@/checkout/schemas';
import { Input } from '@/shared/ui/atoms/Input';
import { Select } from '@/shared/ui/atoms/Select';
import { CardNumberField } from '@/shared/ui/molecules/CardNumberField';
import { ExpiryCvcRow } from '@/shared/ui/molecules/ExpiryCvcRow';
import { FormField } from '@/shared/ui/molecules/FormField';

export interface CardFormProps {
  /** Locks every field, for example while the card is being tokenized. */
  disabled?: boolean;
}

const INSTALLMENT_OPTIONS = [1, 3, 6, 12] as const;

/** Card fields wired to the surrounding `FormProvider` (`cardSchema` rules and messages). */
export function CardForm({ disabled = false }: CardFormProps) {
  const {
    control,
    register,
    formState: { errors },
  } = useFormContext<CardFormValues>();

  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0" disabled={disabled}>
      <legend className="text-md mb-1 p-0 font-bold">Tarjeta</legend>
      <Controller
        control={control}
        name="number"
        render={({ field }) => (
          <CardNumberField
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            ref={field.ref}
            error={errors.number?.message}
            disabled={disabled}
          />
        )}
      />
      <FormField label="Nombre en la tarjeta" error={errors.holder?.message}>
        <Input
          {...register('holder')}
          disabled={disabled}
          autoComplete="cc-name"
          placeholder="Como aparece en la tarjeta"
        />
      </FormField>
      <Controller
        control={control}
        name="expiry"
        render={({ field: expiry }) => (
          <Controller
            control={control}
            name="cvc"
            render={({ field: cvc }) => (
              <ExpiryCvcRow
                expiry={expiry.value}
                cvc={cvc.value}
                onExpiryChange={expiry.onChange}
                onCvcChange={cvc.onChange}
                onExpiryBlur={expiry.onBlur}
                onCvcBlur={cvc.onBlur}
                expiryRef={expiry.ref}
                cvcRef={cvc.ref}
                errors={{ expiry: errors.expiry?.message, cvc: errors.cvc?.message }}
                disabled={disabled}
              />
            )}
          />
        )}
      />
      <Controller
        control={control}
        name="installments"
        render={({ field }) => (
          <FormField
            label="Cuotas"
            hint="Elige 1, 3, 6 o 12 cuotas."
            error={errors.installments?.message}
          >
            <Select
              name={field.name}
              ref={field.ref}
              value={String(field.value)}
              onChange={(event) => {
                field.onChange(Number(event.target.value));
              }}
              onBlur={field.onBlur}
              disabled={disabled}
            >
              {INSTALLMENT_OPTIONS.map((count) => (
                <option key={count} value={count}>
                  {count === 1 ? '1 cuota' : `${count} cuotas`}
                </option>
              ))}
            </Select>
          </FormField>
        )}
      />
    </fieldset>
  );
}
