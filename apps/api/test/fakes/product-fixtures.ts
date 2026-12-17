import { Product } from '../../src/domain/entities/product';

export function makeProduct(n: number, overrides: { name?: string; stock?: number } = {}): Product {
  const result = Product.create({
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    name: overrides.name ?? `Producto ${String(n).padStart(2, '0')}`,
    description: 'Descripción',
    priceInCents: 1000000,
    currency: 'COP',
    stock: overrides.stock ?? 5,
    imageUrl: `/images/products/${n}.webp`,
  });
  if (!result.ok) throw new Error('invalid fixture');
  return result.value;
}
