import type { Product as PrismaProduct } from '@prisma/client';

import { Product } from '../../../domain/entities/product';

export function toDomainProduct(row: PrismaProduct): Product {
  const result = Product.create({
    id: row.id,
    name: row.name,
    description: row.description,
    priceInCents: row.priceInCents,
    currency: row.currency as 'COP',
    stock: row.stock,
    imageUrl: row.imageUrl,
  });
  if (!result.ok) throw new Error(`Corrupt product row ${row.id}`);
  return result.value;
}
