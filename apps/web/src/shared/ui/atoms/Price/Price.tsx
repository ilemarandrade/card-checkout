import { formatCOP } from '@/shared/lib/format-cop';

export interface PriceProps {
  cents: number;
  size?: 'md' | 'lg' | 'xl';
}

const sizeClasses = {
  md: 'text-md',
  lg: 'text-xl',
  xl: 'text-2xl',
} as const;

export function Price({ cents, size = 'lg' }: PriceProps) {
  return (
    <span
      className={`${sizeClasses[size]} whitespace-nowrap font-bold tabular-nums leading-tight text-neutral-900`}
    >
      {formatCOP(cents)}
      {size === 'md' ? null : (
        <small className="ml-0.5 text-xs font-medium text-neutral-500">COP</small>
      )}
    </span>
  );
}
