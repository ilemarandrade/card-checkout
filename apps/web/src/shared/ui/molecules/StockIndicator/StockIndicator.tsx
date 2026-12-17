import { Badge } from '@/shared/ui/atoms/Badge';

export interface StockIndicatorProps {
  stock: number;
}

export function StockIndicator({ stock }: StockIndicatorProps) {
  if (stock <= 0) return <Badge tone="neutral">Agotado</Badge>;
  if (stock === 1) return <Badge tone="low">Última unidad</Badge>;
  if (stock <= 3) return <Badge tone="low">Últimas {stock} unidades</Badge>;
  return <Badge tone="success">{stock} disponibles</Badge>;
}
