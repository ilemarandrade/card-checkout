export interface CardBrandLogoProps {
  brand: 'VISA' | 'MASTERCARD' | 'UNKNOWN';
}

export function CardBrandLogo({ brand }: CardBrandLogoProps) {
  if (brand === 'UNKNOWN') return null;

  if (brand === 'VISA') {
    return (
      <svg role="img" aria-label="VISA" viewBox="0 0 48 30" className="h-7.5 w-12 flex-none">
        <rect
          x="0.5"
          y="0.5"
          width="47"
          height="29"
          rx="8"
          className="fill-neutral-0 stroke-neutral-300"
        />
        <text
          x="24"
          y="20"
          textAnchor="middle"
          fontStyle="italic"
          fontWeight="700"
          fontSize="12"
          letterSpacing="0.5"
          className="fill-neutral-900"
        >
          VISA
        </text>
      </svg>
    );
  }

  return (
    <svg role="img" aria-label="Mastercard" viewBox="0 0 48 30" className="h-7.5 w-12 flex-none">
      <rect
        x="0.5"
        y="0.5"
        width="47"
        height="29"
        rx="8"
        className="fill-neutral-0 stroke-neutral-300"
      />
      <circle cx="20" cy="15" r="6" className="fill-neutral-700" />
      <circle cx="28" cy="15" r="6" className="fill-neutral-500" />
    </svg>
  );
}
