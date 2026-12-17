import { ProductStockResponse } from './product-stock.response';
import { ProductResponse } from './product.response';
import { makeProduct } from '../../../../test/fakes/product-fixtures';

describe('product responses', () => {
  it('maps a product to its response keys only', () => {
    const product = makeProduct(1);
    expect(ProductResponse.from(product)).toEqual({
      id: product.id,
      name: product.name,
      description: product.description,
      priceInCents: product.priceInCents,
      currency: 'COP',
      stock: product.stock,
      imageUrl: product.imageUrl,
    });
  });

  it('maps a stock', () => {
    expect(ProductStockResponse.from({ productId: 'p1', available: 0 })).toEqual({
      productId: 'p1',
      available: 0,
    });
  });
});
