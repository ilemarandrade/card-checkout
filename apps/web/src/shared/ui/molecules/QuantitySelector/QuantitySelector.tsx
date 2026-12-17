export interface QuantitySelectorProps {
  value: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

/** The API accepts a quantity between 1 and 5. */
const MAX_QUANTITY = 5;

const stepClasses = [
  'size-11 rounded-pill text-lg font-bold text-neutral-900 hover:bg-neutral-100',
  '-outline-offset-3 focus-visible:outline-3 focus-visible:outline-primary-500',
  'disabled:cursor-not-allowed disabled:text-neutral-500 disabled:hover:bg-transparent',
].join(' ');

export function QuantitySelector({
  value,
  max,
  onChange,
  disabled = false,
}: QuantitySelectorProps) {
  const upper = Math.min(max, MAX_QUANTITY);
  const blocked = disabled || upper < 1;
  const stockLimited = !blocked && max < MAX_QUANTITY && value >= upper;

  return (
    <div className="flex flex-col items-start gap-2">
      <div
        role="group"
        aria-label="Cantidad"
        className="rounded-pill bg-neutral-0 inline-flex items-center border border-neutral-300"
      >
        <button
          type="button"
          aria-label="Disminuir cantidad"
          className={stepClasses}
          disabled={blocked || value <= 1}
          onClick={() => onChange(value - 1)}
        >
          −
        </button>
        <output aria-live="polite" className="min-w-8 text-center font-bold tabular-nums">
          {value}
        </output>
        <button
          type="button"
          aria-label="Aumentar cantidad"
          className={stepClasses}
          disabled={blocked || value >= upper}
          onClick={() => onChange(value + 1)}
        >
          +
        </button>
      </div>
      {stockLimited ? (
        <span className="text-xs text-neutral-500">
          Máximo {upper} {upper === 1 ? 'unidad' : 'unidades'}: es el stock disponible.
        </span>
      ) : null}
    </div>
  );
}
