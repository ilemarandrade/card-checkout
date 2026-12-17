import { ListProducts } from './list-products.use-case';
import { InMemoryProductRepository } from '../../../test/fakes/in-memory-product.repository';
import { makeProduct } from '../../../test/fakes/product-fixtures';

const many = (n: number) => Array.from({ length: n }, (_, i) => makeProduct(i + 1));

describe('ListProducts', () => {
  it('devuelve los 3 productos ordenados por nombre', async () => {
    const repo = new InMemoryProductRepository([
      makeProduct(1, { name: 'Zapatos' }),
      makeProduct(2, { name: 'Audífonos' }),
      makeProduct(3, { name: 'Mochila' }),
    ]);
    const r = await new ListProducts(repo).execute({ page: 1, limit: 10 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.items.map((p) => p.name)).toEqual(['Audífonos', 'Mochila', 'Zapatos']);
    expect(r.value).toMatchObject({ page: 1, limit: 10, total: 3, totalPages: 1, hasNext: false });
  });

  it('desempata por id cuando el nombre se repite', async () => {
    const a = makeProduct(2, { name: 'Igual' });
    const b = makeProduct(1, { name: 'Igual' });
    const r = await new ListProducts(new InMemoryProductRepository([a, b])).execute({
      page: 1,
      limit: 10,
    });
    expect(r.ok && r.value.items.map((p) => p.id)).toEqual([b.id, a.id]);
  });

  it('pagina 25 productos', async () => {
    const uc = new ListProducts(new InMemoryProductRepository(many(25)));
    const first = await uc.execute({ page: 1, limit: 10 });
    const last = await uc.execute({ page: 3, limit: 10 });
    const beyond = await uc.execute({ page: 4, limit: 10 });
    expect(first.ok && first.value).toMatchObject({ totalPages: 3, hasNext: true });
    expect(first.ok && first.value.items).toHaveLength(10);
    expect(last.ok && last.value.items).toHaveLength(5);
    expect(last.ok && last.value.hasNext).toBe(false);
    expect(beyond.ok && beyond.value.items).toEqual([]);
    expect(beyond.ok && beyond.value.hasNext).toBe(false);
  });

  it('con repositorio vacío devuelve totalPages 0', async () => {
    const r = await new ListProducts(new InMemoryProductRepository()).execute({
      page: 1,
      limit: 10,
    });
    expect(r.ok && r.value).toEqual({
      items: [],
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 0,
      hasNext: false,
    });
  });
});
