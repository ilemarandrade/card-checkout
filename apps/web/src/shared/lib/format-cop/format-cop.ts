const copFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

/** Formats an amount in COP cents as pesos, e.g. 11300000 -> "$ 113.000". */
export function formatCOP(cents: number): string {
  return copFormatter.format(cents / 100);
}
