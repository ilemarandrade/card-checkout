import { createAppStore } from '@/app/store';
import type { ProductDto } from '@/catalog/api/catalog-api';
import type { Pagination } from '@/shared/api/api-response';

import {
  dismissPurchaseToast,
  fetchMoreProducts,
  fetchProductById,
  fetchProducts,
  selectCatalogError,
  selectCatalogStatus,
  selectHasMoreProducts,
  selectProductById,
  selectProducts,
  selectPurchaseToast,
  showPurchaseToast,
} from './catalog.slice';
import { envelope, errorEnvelope } from '../../../test/api-fixtures';
import { respond, useFakeAdapter } from '../../../test/fake-adapter';

function product(n: number): ProductDto {
  return {
    id: `id-${n}`,
    name: `Producto ${n}`,
    description: 'Descripción',
    priceInCents: 1_000_000 + n,
    currency: 'COP',
    stock: 5,
    imageUrl: `/images/${n}.webp`,
  };
}

const page = (from: number, count = 10) =>
  Array.from({ length: count }, (_, i) => product(from + i));
const pagination = (n: number, hasNext: boolean): Pagination => ({
  page: n,
  limit: 10,
  total: 20,
  totalPages: 2,
  hasNext,
});

const handler = jest.fn();

function servePages() {
  handler.mockImplementation((config) => {
    const n = config.params.page as number;
    return respond(
      config,
      200,
      envelope(page((n - 1) * 10 + 1), { pagination: pagination(n, n === 1) }),
    );
  });
}

describe('catalog slice', () => {
  useFakeAdapter(handler);
  beforeEach(() => handler.mockReset());

  it('loads the first page', async () => {
    servePages();
    const store = createAppStore();
    expect(selectCatalogStatus(store.getState())).toBe('idle');
    await store.dispatch(fetchProducts());
    const state = store.getState();
    expect(selectCatalogStatus(state)).toBe('succeeded');
    expect(selectProducts(state)).toHaveLength(10);
    expect(state.catalog.pagination?.hasNext).toBe(true);
    expect(selectHasMoreProducts(state)).toBe(true);
    expect(handler.mock.calls[0][0].params).toEqual({ page: 1, limit: 10 });
  });

  it('appends the next page without duplicates and stops at the end', async () => {
    servePages();
    const store = createAppStore();
    await store.dispatch(fetchProducts());
    await store.dispatch(fetchMoreProducts());
    const state = store.getState();
    const ids = selectProducts(state).map((p) => p.id);
    expect(ids).toHaveLength(20);
    expect(new Set(ids).size).toBe(20);
    expect(state.catalog.pagination?.hasNext).toBe(false);
    expect(selectHasMoreProducts(state)).toBe(false);

    handler.mockClear();
    await store.dispatch(fetchMoreProducts());
    expect(handler).not.toHaveBeenCalled();
  });

  it('does not repeat ids returned again by a later page', async () => {
    handler.mockImplementation((config) =>
      respond(config, 200, envelope(page(1), { pagination: pagination(config.params.page, true) })),
    );
    const store = createAppStore();
    await store.dispatch(fetchProducts());
    await store.dispatch(fetchMoreProducts());
    expect(selectProducts(store.getState())).toHaveLength(10);
  });

  it('keeps the items when fetchMoreProducts fails, and fetchProducts clears the error', async () => {
    servePages();
    const store = createAppStore();
    await store.dispatch(fetchProducts());
    handler.mockImplementation((config) =>
      respond(config, 500, errorEnvelope(500, 'INTERNAL', 'Ocurrió un error inesperado.')),
    );
    await store.dispatch(fetchMoreProducts());
    let state = store.getState();
    expect(selectProducts(state)).toHaveLength(10);
    expect(selectCatalogStatus(state)).toBe('failed');
    expect(selectCatalogError(state)?.status).toBe(500);

    servePages();
    await store.dispatch(fetchProducts());
    state = store.getState();
    expect(selectCatalogError(state)).toBeNull();
    expect(selectCatalogStatus(state)).toBe('succeeded');
  });

  it('records a failed first load', async () => {
    handler.mockImplementation((config) =>
      respond(config, 404, errorEnvelope(404, 'NOT_FOUND', 'El recurso no existe.')),
    );
    const store = createAppStore();
    await store.dispatch(fetchProducts());
    expect(selectCatalogStatus(store.getState())).toBe('failed');
    expect(selectCatalogError(store.getState())?.code).toBe('NOT_FOUND');
  });

  it('stores a generic error when something other than ApiError is thrown', async () => {
    handler.mockImplementation(() => {
      throw new Error('boom');
    });
    const store = createAppStore();
    await store.dispatch(fetchProducts());
    expect(selectCatalogError(store.getState())).toMatchObject({ code: 'UNKNOWN', status: 0 });
  });

  it('makes a single request for two dispatches in a row', async () => {
    servePages();
    const store = createAppStore();
    const first = store.dispatch(fetchProducts());
    const second = store.dispatch(fetchProducts());
    expect(selectCatalogStatus(store.getState())).toBe('loading');
    await Promise.all([first, second]);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('does not fetch more while loading more', async () => {
    servePages();
    const store = createAppStore();
    await store.dispatch(fetchProducts());
    const first = store.dispatch(fetchMoreProducts());
    expect(selectCatalogStatus(store.getState())).toBe('loadingMore');
    await Promise.all([first, store.dispatch(fetchMoreProducts())]);
    expect(handler).toHaveBeenCalledTimes(2);
  });

  it('selects a product by id', async () => {
    servePages();
    const store = createAppStore();
    await store.dispatch(fetchProducts());
    expect(selectProductById(store.getState(), 'id-3')?.name).toBe('Producto 3');
    expect(selectProductById(store.getState(), 'nope')).toBeUndefined();
  });

  it('fetchProductById adds a missing product and replaces a known one', async () => {
    const store = createAppStore();
    handler.mockImplementation((c) => respond(c, 200, envelope(product(7))));
    await store.dispatch(fetchProductById('id-7'));
    expect(selectProductById(store.getState(), 'id-7')?.name).toBe('Producto 7');
    handler.mockImplementation((c) => respond(c, 200, envelope({ ...product(7), stock: 1 })));
    await store.dispatch(fetchProductById('id-7'));
    expect(selectProducts(store.getState())).toHaveLength(1);
    expect(selectProductById(store.getState(), 'id-7')?.stock).toBe(1);
  });

  it('keeps the state serializable', async () => {
    const warn = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    handler.mockImplementation((config) =>
      respond(config, 500, errorEnvelope(500, 'INTERNAL', 'Ocurrió un error inesperado.')),
    );
    const store = createAppStore();
    await store.dispatch(fetchProducts());
    expect(warn).not.toHaveBeenCalled();
    expect(JSON.parse(JSON.stringify(store.getState()))).toEqual(store.getState());
    warn.mockRestore();
  });
});

describe('purchase toast', () => {
  it('starts off, turns on with showPurchaseToast and off with dismissPurchaseToast', () => {
    const store = createAppStore();
    expect(selectPurchaseToast(store.getState())).toBe(false);
    store.dispatch(showPurchaseToast());
    expect(selectPurchaseToast(store.getState())).toBe(true);
    store.dispatch(dismissPurchaseToast());
    expect(selectPurchaseToast(store.getState())).toBe(false);
  });
});
