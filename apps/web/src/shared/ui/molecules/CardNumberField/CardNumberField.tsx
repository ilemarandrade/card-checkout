import { forwardRef } from 'react';
import type { ChangeEvent } from 'react';

import { detectCardBrand, formatCardNumber, normalizeCardNumber } from '@/shared/lib/card';
import { CardBrandLogo } from '@/shared/ui/atoms/CardBrandLogo';
import { Input } from '@/shared/ui/atoms/Input';
import { FormField } from '@/shared/ui/molecules/FormField';

export interface CardNumberFieldProps {
  /** Digits only. */
  value: string;
  onChange: (digits: string) => void;
  onBlur?: () => void;
  error?: string;
  disabled?: boolean;
}

const MAX_DIGITS = 19;

export const CardNumberField = forwardRef<HTMLInputElement, CardNumberFieldProps>(
  function CardNumberField({ value, onChange, onBlur, error, disabled = false }, ref) {
    const brand = detectCardBrand(normalizeCardNumber(value));

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
      onChange(normalizeCardNumber(event.target.value).slice(0, MAX_DIGITS));
    };

    return (
      <FormField label="Número de tarjeta" hint="Aceptamos VISA y Mastercard." error={error}>
        {({ id, 'aria-describedby': describedBy, invalid }) => (
          <div className="relative flex items-center">
            <Input
              ref={ref}
              id={id}
              aria-describedby={describedBy}
              invalid={invalid}
              withBrand
              value={formatCardNumber(value)}
              onChange={handleChange}
              onBlur={onBlur}
              disabled={disabled}
              inputMode="numeric"
              autoComplete="cc-number"
              placeholder="0000 0000 0000 0000"
            />
            <span className="pointer-events-none absolute right-3 flex">
              <CardBrandLogo brand={brand} />
            </span>
          </div>
        )}
      </FormField>
    );
  },
);
