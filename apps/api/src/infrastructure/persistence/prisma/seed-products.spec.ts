import { SEED_PRODUCTS } from './seed-products';
import { Product } from '../../../domain/entities/product';

describe('SEED_PRODUCTS', () => {
  it('has 20 unique ids and image slugs that pass Product.create', () => {
    expect(SEED_PRODUCTS).toHaveLength(20);
    expect(new Set(SEED_PRODUCTS.map((p) => p.id)).size).toBe(20);
    expect(new Set(SEED_PRODUCTS.map((p) => p.imageUrl)).size).toBe(20);
    for (const p of SEED_PRODUCTS) {
      expect(Product.create(p).ok).toBe(true);
      expect(p.imageUrl).toMatch(/^\/images\/products\/[a-z0-9-]+\.webp$/);
      expect(p.description.length).toBeGreaterThanOrEqual(20);
      expect(p.description.length).toBeLessThanOrEqual(160);
    }
  });

  it('covers high, low and zero stock', () => {
    expect(SEED_PRODUCTS.filter((p) => p.stock > 3)).toHaveLength(10);
    expect(SEED_PRODUCTS.filter((p) => p.stock >= 1 && p.stock <= 3)).toHaveLength(6);
    expect(SEED_PRODUCTS.filter((p) => p.stock === 0)).toHaveLength(4);
  });
});
