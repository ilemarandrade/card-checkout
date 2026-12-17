import { formatCOP } from '@/shared/lib/format-cop';

export interface SummaryRowProps {
  label: string;
  /** Amount in COP cents. */
  cents: number;
  /** Total line: top border, larger and bold. */
  emphasis?: boolean;
}

/** One concept-value line. Render inside a `<dl>`: the label wraps, the amount never does. */
export function SummaryRow({ label, cents, emphasis = false }: SummaryRowProps) {
  const rowClasses = emphasis ? 'mt-2 border-t border-neutral-300 pt-3 text-lg' : 'py-2 text-sm';
  const labelClasses = emphasis ? 'font-bold text-neutral-900' : 'text-neutral-700';
  const amountClasses = emphasis ? 'font-bold' : 'font-medium';

  return (
    <div className={`flex justify-between gap-4 leading-snug ${rowClasses}`}>
      <dt className={`min-w-0 break-words ${labelClasses}`}>{label}</dt>
      <dd className={`m-0 whitespace-nowrap text-right tabular-nums ${amountClasses}`}>
        {formatCOP(cents)}
      </dd>
    </div>
  );
}
