import type { Product as PrismaProduct } from '@prisma/client';

import { toDomainProduct } from './product.mapper';

const row: PrismaProduct = {
  id: '0f8b6d4e-1a2b-4c3d-8e9f-000000000001',
  name: 'Reloj',
  description: 'Un reloj de prueba.',
  priceInCents: 1000,
  currency: 'COP',
  stock: 4,
  imageUrl: '/images/products/reloj.webp',
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('toDomainProduct', () => {
  it('maps a valid row to a domain product', () => {
    const product = toDomainProduct(row);
    expect(product.id).toBe(row.id);
    expect(product.stock).toBe(4);
    expect(product.currency).toBe('COP');
  });

  it('throws on a corrupt row', () => {
    expect(() => toDomainProduct({ ...row, stock: -1 })).toThrow(`Corrupt product row ${row.id}`);
  });
});
