import type { ChangeEvent, Ref } from 'react';

import { normalizeCardNumber } from '@/shared/lib/card';
import { Input } from '@/shared/ui/atoms/Input';
import { FormField } from '@/shared/ui/molecules/FormField';

export interface ExpiryCvcRowProps {
  expiry: string;
  cvc: string;
  onExpiryChange: (expiry: string) => void;
  onCvcChange: (cvc: string) => void;
  onExpiryBlur?: () => void;
  onCvcBlur?: () => void;
  /** Lets a form library focus the field that failed validation. */
  expiryRef?: Ref<HTMLInputElement>;
  cvcRef?: Ref<HTMLInputElement>;
  errors?: { expiry?: string; cvc?: string };
  disabled?: boolean;
}

const MAX_EXPIRY_DIGITS = 4;
const MAX_CVC_DIGITS = 4;

/** Turns any typed text into the `MM/AA` mask: `1226` becomes `12/26`. */
function maskExpiry(raw: string): string {
  const digits = normalizeCardNumber(raw).slice(0, MAX_EXPIRY_DIGITS);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

export function ExpiryCvcRow({
  expiry,
  cvc,
  onExpiryChange,
  onCvcChange,
  onExpiryBlur,
  onCvcBlur,
  expiryRef,
  cvcRef,
  errors,
  disabled = false,
}: ExpiryCvcRowProps) {
  const handleExpiry = (event: ChangeEvent<HTMLInputElement>) => {
    onExpiryChange(maskExpiry(event.target.value));
  };
  const handleCvc = (event: ChangeEvent<HTMLInputElement>) => {
    onCvcChange(normalizeCardNumber(event.target.value).slice(0, MAX_CVC_DIGITS));
  };

  return (
    <div className="grid grid-cols-2 gap-3">
      <FormField label="Vence" hint="Mes/Año" error={errors?.expiry}>
        <Input
          ref={expiryRef}
          value={maskExpiry(expiry)}
          onChange={handleExpiry}
          onBlur={onExpiryBlur}
          disabled={disabled}
          inputMode="numeric"
          autoComplete="cc-exp"
          placeholder="MM/AA"
          maxLength={5}
        />
      </FormField>
      <FormField label="CVC" hint="3 o 4 dígitos" error={errors?.cvc}>
        <Input
          ref={cvcRef}
          value={cvc}
          onChange={handleCvc}
          onBlur={onCvcBlur}
          disabled={disabled}
          inputMode="numeric"
          autoComplete="cc-csc"
          placeholder="123"
          maxLength={MAX_CVC_DIGITS}
        />
      </FormField>
    </div>
  );
}
