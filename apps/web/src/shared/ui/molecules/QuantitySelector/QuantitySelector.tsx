import { Button } from '@/shared/ui/atoms/Button';
import { Text } from '@/shared/ui/atoms/Text';

export interface QuantitySelectorProps {
  value: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

/** The API accepts a quantity between 1 and 5. */
const MAX_QUANTITY = 5;

export function QuantitySelector({
  value,
  max,
  onChange,
  disabled = false,
}: QuantitySelectorProps) {
  const upper = Math.min(max, MAX_QUANTITY);
  const blocked = disabled || upper < 1;

  return (
    <div className="inline-flex items-center gap-3">
      <Button
        variant="ghost"
        size="md"
        aria-label="Disminuir cantidad"
        disabled={blocked || value <= 1}
        onClick={() => onChange(value - 1)}
      >
        −
      </Button>
      <Text as="span" weight="bold" aria-live="polite" className="min-w-6 text-center">
        {value}
      </Text>
      <Button
        variant="ghost"
        size="md"
        aria-label="Aumentar cantidad"
        disabled={blocked || value >= upper}
        onClick={() => onChange(value + 1)}
      >
        +
      </Button>
    </div>
  );
}
