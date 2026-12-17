import type { ButtonHTMLAttributes } from 'react';

import { Spinner } from '@/shared/ui/atoms/Spinner';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant: 'primary' | 'secondary' | 'ghost';
  size?: 'md' | 'lg';
  loading?: boolean;
  fullWidth?: boolean;
}

const variantClasses = {
  primary:
    'border-neutral-900 bg-accent-500 text-neutral-900 hover:-translate-y-px hover:shadow-md',
  secondary: 'border-neutral-900 bg-neutral-900 text-accent-500 hover:bg-neutral-700',
  ghost: 'border-neutral-900 bg-transparent text-neutral-900 hover:bg-neutral-100',
} as const;

const sizeClasses = {
  md: 'min-h-11 min-w-11 px-4 text-sm',
  lg: 'min-h-12 min-w-11 px-6 text-md',
} as const;

export function Button({
  variant,
  size = 'lg',
  loading = false,
  fullWidth = false,
  type = 'button',
  disabled,
  className,
  children,
  ...rest
}: ButtonProps) {
  const classes = [
    'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-pill border-2 font-bold leading-none',
    'transition duration-fast focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary-500',
    'disabled:cursor-not-allowed disabled:border-neutral-100 disabled:bg-neutral-100 disabled:text-neutral-500 disabled:shadow-none disabled:hover:translate-y-0',
    variantClasses[variant],
    sizeClasses[size],
    fullWidth ? 'w-full' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      {...rest}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading ? 'true' : undefined}
      className={classes}
    >
      {loading ? <Spinner label="Cargando" /> : null}
      {children}
    </button>
  );
}
