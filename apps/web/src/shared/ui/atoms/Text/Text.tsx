import type { HTMLAttributes } from 'react';

export interface TextProps extends HTMLAttributes<HTMLElement> {
  as?: 'p' | 'span' | 'h1' | 'h2' | 'h3';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  weight?: 'regular' | 'medium' | 'bold';
  tone?: 'default' | 'soft' | 'muted' | 'danger';
}

const sizeClasses = {
  xs: 'text-xs',
  sm: 'text-sm',
  md: 'text-md',
  lg: 'text-lg',
  xl: 'text-xl',
  '2xl': 'text-2xl',
} as const;

const weightClasses = {
  regular: 'font-regular',
  medium: 'font-medium',
  bold: 'font-bold',
} as const;

const toneClasses = {
  default: 'text-neutral-900',
  soft: 'text-neutral-700',
  muted: 'text-neutral-500',
  danger: 'text-danger-500',
} as const;

export function Text({
  as: Tag = 'p',
  size = 'md',
  weight = 'regular',
  tone = 'default',
  className,
  ...rest
}: TextProps) {
  const classes = [sizeClasses[size], weightClasses[weight], toneClasses[tone], className ?? '']
    .filter(Boolean)
    .join(' ');
  return <Tag {...rest} className={classes} />;
}
