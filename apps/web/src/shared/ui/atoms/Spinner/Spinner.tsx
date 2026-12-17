export interface SpinnerProps {
  label: string;
}

export function Spinner({ label }: SpinnerProps) {
  return (
    <span role="status" aria-label={label} className="inline-flex items-center">
      <span
        aria-hidden="true"
        className="rounded-pill size-5 animate-spin border-2 border-current border-t-transparent motion-reduce:animate-none"
      />
    </span>
  );
}
