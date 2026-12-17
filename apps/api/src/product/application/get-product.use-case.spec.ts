import { GetProduct } from './get-product.use-case';
import { InMemoryProductRepository } from '../../../test/fakes/in-memory-product.repository';
import { makeProduct } from '../../../test/fakes/product-fixtures';

describe('GetProduct', () => {
  it('devuelve el producto existente', async () => {
    const product = makeProduct(1);
    const r = await new GetProduct(new InMemoryProductRepository([product])).execute(product.id);
    expect(r).toEqual({ ok: true, value: product });
  });

  it('devuelve PRODUCT_NOT_FOUND con el productId si no existe', async () => {
    const r = await new GetProduct(new InMemoryProductRepository()).execute('missing');
    expect(!r.ok && r.error.code).toBe('PRODUCT_NOT_FOUND');
    expect(!r.ok && r.error.details?.productId).toBe('missing');
  });
});
