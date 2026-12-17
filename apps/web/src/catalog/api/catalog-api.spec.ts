import { getProduct, getProducts, PAGE_SIZE } from './catalog-api';
import { envelope } from '../../../test/api-fixtures';
import { respond, useFakeAdapter } from '../../../test/fake-adapter';

const handler = jest.fn();

describe('getProducts', () => {
  useFakeAdapter(handler);

  it('asks for the page with the default size', async () => {
    const pagination = { page: 2, limit: 10, total: 11, totalPages: 2, hasNext: false };
    handler.mockImplementation((c) => respond(c, 200, envelope([], { pagination })));
    expect(await getProducts(2)).toEqual({ items: [], pagination });
    expect(handler.mock.calls[0][0].params).toEqual({ page: 2, limit: PAGE_SIZE });
  });

  it('falls back to a single-page pagination when the API sends none', async () => {
    handler.mockImplementation((c) => respond(c, 200, envelope([])));
    expect((await getProducts(1, 5)).pagination).toMatchObject({
      page: 1,
      limit: 5,
      hasNext: false,
    });
  });
});

describe('getProduct', () => {
  useFakeAdapter(handler);

  it('reads one product from GET /products/:id', async () => {
    const product = { id: 'p 1', name: 'X' };
    handler.mockImplementation((c) => respond(c, 200, envelope(product)));
    expect(await getProduct('p 1')).toEqual(product);
    expect(handler.mock.calls.at(-1)[0].url).toBe('/products/p%201');
  });
});
