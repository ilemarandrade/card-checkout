import { GetProductStock } from './get-product-stock.use-case';
import { InMemoryProductRepository } from '../../../test/fakes/in-memory-product.repository';
import { makeProduct } from '../../../test/fakes/product-fixtures';

describe('GetProductStock', () => {
  it.each([3, 0])('devuelve el stock %i', async (stock) => {
    const product = makeProduct(1, { stock });
    const r = await new GetProductStock(new InMemoryProductRepository([product])).execute(
      product.id,
    );
    expect(r).toEqual({ ok: true, value: { productId: product.id, available: stock } });
  });

  it('devuelve PRODUCT_NOT_FOUND si no existe', async () => {
    const r = await new GetProductStock(new InMemoryProductRepository()).execute('missing');
    expect(!r.ok && r.error.code).toBe('PRODUCT_NOT_FOUND');
    expect(!r.ok && r.error.details?.productId).toBe('missing');
  });
});
