import type { ReactNode } from 'react';

export interface BadgeProps {
  tone: 'success' | 'danger' | 'warning' | 'neutral';
  children: ReactNode;
}

const toneClasses = {
  success: 'bg-primary-50 text-primary-700',
  danger: 'border border-danger-500 bg-neutral-0 text-danger-500',
  warning: 'border border-warning-500 bg-neutral-0 text-warning-500',
  neutral: 'bg-neutral-100 text-neutral-700',
} as const;

export function Badge({ tone, children }: BadgeProps) {
  return (
    <span
      className={`rounded-pill inline-flex items-center whitespace-nowrap px-3 py-1 text-xs font-medium ${toneClasses[tone]}`}
    >
      {children}
    </span>
  );
}
