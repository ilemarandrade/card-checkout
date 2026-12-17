import { useState } from 'react';

import type { ProductDto } from '@/catalog';
import { Button } from '@/shared/ui/atoms/Button';
import { Price } from '@/shared/ui/atoms/Price';
import { Text } from '@/shared/ui/atoms/Text';
import { QuantitySelector } from '@/shared/ui/molecules/QuantitySelector';
import { StockIndicator } from '@/shared/ui/molecules/StockIndicator';

export interface ProductCardProps {
  product: ProductDto;
  onPay: (quantity: number) => void;
  /** Above-the-fold card: load its image eagerly with high priority. */
  priority?: boolean;
}

/** `/a/b.webp` → `/a/b@2x.webp` */
export function retina(imageUrl: string): string {
  return imageUrl.replace(/(\.[^./]+)$/, '@2x$1');
}

export function ProductCard({ product, onPay, priority = false }: ProductCardProps) {
  const [quantity, setQuantity] = useState(1);
  const soldOut = product.stock <= 0;

  return (
    <article className="bg-neutral-0 flex flex-col overflow-hidden rounded-lg border border-neutral-100 shadow-sm">
      <img
        src={product.imageUrl}
        srcSet={`${product.imageUrl} 1x, ${retina(product.imageUrl)} 2x`}
        width={400}
        height={400}
        alt={product.name}
        decoding="async"
        loading={priority ? 'eager' : 'lazy'}
        // React 18 only forwards the lowercase attribute (its typings predate `fetchPriority`).
        {...(priority ? { fetchpriority: 'high' } : {})}
        className="aspect-square w-full object-cover"
      />
      <div className="flex flex-col gap-3 p-4">
        <Text as="h2" size="lg" className="break-words">
          {product.name}
        </Text>
        <Text tone="muted" className="break-words">
          {product.description}
        </Text>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Price cents={product.priceInCents} />
          <StockIndicator stock={product.stock} />
        </div>
        <QuantitySelector
          value={quantity}
          max={product.stock}
          onChange={setQuantity}
          disabled={soldOut}
        />
        <Button variant="primary" fullWidth disabled={soldOut} onClick={() => onPay(quantity)}>
          Pagar con tarjeta de crédito
        </Button>
      </div>
    </article>
  );
}
