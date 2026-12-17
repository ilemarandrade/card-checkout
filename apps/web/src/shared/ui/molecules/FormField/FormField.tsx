import { cloneElement, isValidElement, useId } from 'react';
import type { ReactElement, ReactNode } from 'react';

import { Icon } from '@/shared/ui/atoms/Icon';
import { Label } from '@/shared/ui/atoms/Label';

export interface FormFieldControlProps {
  id: string;
  'aria-describedby'?: string;
  invalid: boolean;
}

export interface FormFieldProps {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  /**
   * A single control (`Input`, `Select`) that receives `id`, `aria-describedby` and `invalid`,
   * or a function when the control sits inside a wrapper.
   */
  children: ReactElement | ((control: FormFieldControlProps) => ReactNode);
}

export function FormField({ label, error, hint, required = false, children }: FormFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = error ? errorId : hint ? hintId : undefined;
  const control: FormFieldControlProps = {
    id,
    'aria-describedby': describedBy,
    invalid: Boolean(error),
  };

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id} required={required}>
        {label}
      </Label>
      {typeof children === 'function'
        ? children(control)
        : isValidElement(children)
          ? cloneElement(children as ReactElement<Partial<FormFieldControlProps>>, control)
          : null}
      {error ? (
        <span
          id={errorId}
          role="alert"
          className="text-danger-500 flex items-start gap-1 text-xs font-medium leading-snug"
        >
          <Icon name="alert" />
          <span className="min-w-0 break-words">{error}</span>
        </span>
      ) : hint ? (
        <span id={hintId} className="text-xs leading-snug text-neutral-500">
          {hint}
        </span>
      ) : null}
    </div>
  );
}
