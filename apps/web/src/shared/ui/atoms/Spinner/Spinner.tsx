export interface SpinnerProps {
  label: string;
  /** `sm` (20 px) sits inside buttons; `lg` (40 px) is the page-level one. */
  size?: 'sm' | 'lg';
}

const sizeClasses = {
  sm: 'size-5 border-3',
  lg: 'size-10 border-4 text-primary-500',
} as const;

export function Spinner({ label, size = 'sm' }: SpinnerProps) {
  return (
    <span role="status" aria-label={label} className="inline-flex items-center">
      <span
        aria-hidden="true"
        className={`rounded-pill animate-spin border-current border-r-transparent motion-reduce:animate-none ${sizeClasses[size]}`}
      />
    </span>
  );
}
