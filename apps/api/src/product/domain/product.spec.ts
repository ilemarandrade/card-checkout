import { Product, type ProductProps } from './product';

const valid: ProductProps = {
  id: 'p1',
  name: 'Camiseta',
  description: 'Algodón',
  priceInCents: 5000000,
  currency: 'COP',
  stock: 3,
  imageUrl: 'https://img/p1.png',
};

describe('Product.create', () => {
  it('crea un producto válido', () => {
    const r = Product.create(valid);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toMatchObject(valid);
  });

  it.each([
    ['name vacío', { name: '   ' }],
    ['name largo', { name: 'a'.repeat(121) }],
    ['precio negativo', { priceInCents: -1 }],
    ['precio decimal', { priceInCents: 1.5 }],
    ['stock negativo', { stock: -1 }],
    ['stock decimal', { stock: 1.5 }],
    ['imageUrl vacía', { imageUrl: '' }],
    ['currency distinta', { currency: 'USD' as unknown as 'COP' }],
  ])('rechaza %s', (_label, patch) => {
    const r = Product.create({ ...valid, ...patch });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe('VALIDATION');
  });
});
