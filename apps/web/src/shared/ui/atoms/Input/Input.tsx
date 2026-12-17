import { forwardRef } from 'react';
import type { InputHTMLAttributes } from 'react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  /** Leaves room on the right for a `CardBrandLogo`. */
  withBrand?: boolean;
}

export const inputBaseClasses = [
  'min-h-12 w-full rounded-md border border-neutral-300 bg-neutral-0 px-4 text-md text-neutral-900',
  'placeholder:text-neutral-500 transition duration-fast',
  'hover:border-neutral-700',
  'disabled:cursor-not-allowed disabled:border-neutral-100 disabled:bg-neutral-100 disabled:text-neutral-500',
].join(' ');

/** Mirrors the artifact: `invalid` keeps the danger border and 1 px halo even while focused. */
export const inputInvalidClasses =
  'border-danger-500 ring-1 ring-danger-500 focus:border-danger-500 focus:ring-1 focus:ring-danger-500 focus:outline-none';

export const inputValidFocusClasses =
  'focus:border-primary-500 focus:ring-3 focus:ring-primary-100 focus:outline-none';

export function inputStateClasses(invalid: boolean) {
  return invalid ? inputInvalidClasses : inputValidFocusClasses;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { invalid = false, withBrand = false, className, type = 'text', ...rest },
  ref,
) {
  const classes = [
    inputBaseClasses,
    inputStateClasses(invalid),
    withBrand ? 'pr-18' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <input
      {...rest}
      ref={ref}
      type={type}
      aria-invalid={invalid ? 'true' : undefined}
      className={classes}
    />
  );
});
