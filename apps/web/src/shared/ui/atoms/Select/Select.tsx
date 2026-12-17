import { forwardRef } from 'react';
import type { SelectHTMLAttributes } from 'react';

import { inputBaseClasses, inputInvalidClasses } from '@/shared/ui/atoms/Input';

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { invalid = false, className, children, ...rest },
  ref,
) {
  const classes = [
    inputBaseClasses,
    'appearance-none pr-10',
    invalid ? inputInvalidClasses : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="relative flex items-center">
      <select {...rest} ref={ref} aria-invalid={invalid ? 'true' : undefined} className={classes}>
        {children}
      </select>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="pointer-events-none absolute right-3 size-5 fill-none stroke-neutral-900 stroke-2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
    </div>
  );
});
