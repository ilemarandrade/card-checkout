import type { ReactNode } from 'react';

export interface BadgeProps {
  tone: 'success' | 'low' | 'neutral' | 'danger' | 'warning';
  children: ReactNode;
}

const toneClasses = {
  success: 'bg-primary-50 text-primary-700',
  low: 'bg-accent-500 text-neutral-900',
  neutral: 'bg-neutral-100 text-neutral-700',
  danger: 'bg-neutral-0 text-danger-500 inset-ring inset-ring-danger-500',
  warning: 'bg-neutral-0 text-warning-500 inset-ring inset-ring-warning-500',
} as const;

export function Badge({ tone, children }: BadgeProps) {
  return (
    <span
      className={`rounded-pill inline-flex items-center gap-1 whitespace-nowrap px-2.5 py-0.5 text-xs font-bold ${toneClasses[tone]}`}
    >
      <span aria-hidden="true" className="rounded-pill size-1.5 bg-current" />
      {children}
    </span>
  );
}
