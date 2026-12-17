import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import { createTestApp } from './create-test-app';
import { GetProductStock } from '../../src/application/use-cases/get-product-stock.use-case';
import { GetProduct } from '../../src/application/use-cases/get-product.use-case';
import { ListProducts } from '../../src/application/use-cases/list-products.use-case';
import { ProductsController } from '../../src/interfaces/http/products.controller';
import { InMemoryProductRepository } from '../fakes/in-memory-product.repository';
import { makeProduct } from '../fakes/product-fixtures';

const ENVELOPE_KEYS = ['status', 'meta', 'code', 'message', 'data'];
const PRODUCT_KEYS = ['currency', 'description', 'id', 'imageUrl', 'name', 'priceInCents', 'stock'];
const MISSING_ID = '99999999-9999-4999-8999-999999999999';

describe('ProductsController', () => {
  let app: NestExpressApplication;
  let repo: InMemoryProductRepository;
  const soldOut = makeProduct(21, { stock: 0 });

  beforeEach(async () => {
    const products = [...Array.from({ length: 19 }, (_, i) => makeProduct(i + 1)), soldOut];
    repo = new InMemoryProductRepository(products);
    app = await createTestApp({
      controllers: [ProductsController],
      providers: [
        { provide: ListProducts, useFactory: () => new ListProducts(repo) },
        { provide: GetProduct, useFactory: () => new GetProduct(repo) },
        { provide: GetProductStock, useFactory: () => new GetProductStock(repo) },
      ],
    });
  });

  afterEach(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  it('lists the first page ordered by name', async () => {
    const res = await http().get('/api/products').expect(200);
    expect(Object.keys(res.body)).toEqual(ENVELOPE_KEYS);
    expect(res.body.code).toBe('OK');
    const names = res.body.data.map((p: { name: string }) => p.name);
    expect(names).toHaveLength(10);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    expect(res.body.meta.pagination).toEqual({
      page: 1,
      limit: 10,
      total: 20,
      totalPages: 2,
      hasNext: true,
    });
  });

  it('serves page 2 without repeating page 1 and an empty page 3', async () => {
    const first = await http().get('/api/products').expect(200);
    const second = await http().get('/api/products?page=2&limit=10').expect(200);
    const ids1 = first.body.data.map((p: { id: string }) => p.id);
    const ids2 = second.body.data.map((p: { id: string }) => p.id);
    expect(ids2).toHaveLength(10);
    expect(ids2.filter((id: string) => ids1.includes(id))).toEqual([]);
    expect(second.body.meta.pagination.hasNext).toBe(false);

    const third = await http().get('/api/products?page=3').expect(200);
    expect(third.body.data).toEqual([]);
  });

  it('rejects limit above 50', async () => {
    const res = await http().get('/api/products?limit=51').expect(400);
    expect(res.body.code).toBe('VALIDATION');
    expect(res.body.data.errors[0].field).toBe('limit');
  });

  it('gets a product without pagination meta', async () => {
    const res = await http().get(`/api/products/${soldOut.id}`).expect(200);
    expect(Object.keys(res.body)).toEqual(ENVELOPE_KEYS);
    expect(Object.keys(res.body.data).sort()).toEqual(PRODUCT_KEYS);
    expect(res.body.data.id).toBe(soldOut.id);
    expect(res.body.meta.pagination).toBeUndefined();
  });

  it('gets the stock, including a sold out product', async () => {
    const ok = await http()
      .get(`/api/products/${makeProduct(2).id}/stock`)
      .expect(200);
    expect(ok.body.data).toEqual({ productId: makeProduct(2).id, available: 5 });
    const out = await http().get(`/api/products/${soldOut.id}/stock`).expect(200);
    expect(out.body.data).toEqual({ productId: soldOut.id, available: 0 });
  });

  it.each(['', '/stock'])('responds 404 for an unknown product%s', async (suffix) => {
    const res = await http().get(`/api/products/${MISSING_ID}${suffix}`).expect(404);
    expect(Object.keys(res.body)).toEqual(ENVELOPE_KEYS);
    expect(res.body).toMatchObject({
      status: 404,
      code: 'PRODUCT_NOT_FOUND',
      message: 'El producto no existe.',
      data: null,
    });
  });

  it.each(['', '/stock'])('rejects an invalid id%s before touching the repository', async (s) => {
    const spy = jest.spyOn(repo, 'findById');
    const res = await http().get(`/api/products/not-a-uuid${s}`).expect(400);
    expect(res.body.code).toBe('VALIDATION');
    expect(res.body.data.errors[0].field).toBe('id');
    expect(spy).not.toHaveBeenCalled();
  });

  it('hides repository failures behind a 500', async () => {
    repo.failNextWith(new Error('db down secret'));
    const res = await http().get('/api/products').expect(500);
    expect(Object.keys(res.body)).toEqual(ENVELOPE_KEYS);
    expect(res.body.code).toBe('INTERNAL');
    expect(res.body.data).toBeNull();
    expect(JSON.stringify(res.body)).not.toContain('db down secret');
  });

  describe('swagger', () => {
    it('documents the three operations with all their responses and examples', async () => {
      const { body } = await http().get('/api/docs-json').expect(200);
      const list = body.paths['/api/products'].get;
      const get = body.paths['/api/products/{id}'].get;
      const stock = body.paths['/api/products/{id}/stock'].get;

      expect(list.operationId).toBe('Products_list');
      expect(Object.keys(list.responses).sort()).toEqual(['200', '400', '429', '500']);
      const schema = list.responses['200'].content['application/json'].schema.properties;
      expect(schema.data.type).toBe('array');
      expect(schema.data.items.$ref).toContain('ProductResponse');
      expect(schema.meta.properties.pagination).toBeDefined();

      expect(get.operationId).toBe('Products_get');
      expect(Object.keys(get.responses).sort()).toEqual(['200', '400', '404', '429', '500']);

      expect(stock.operationId).toBe('Stock_get');
      expect(stock.tags).toContain('Stock');
      expect(Object.keys(stock.responses).sort()).toEqual(['200', '400', '404', '429', '500']);

      for (const op of [list, get, stock]) {
        for (const response of Object.values<{ content: Record<string, { examples?: object }> }>(
          op.responses,
        )) {
          const examples = response.content['application/json']?.examples ?? {};
          expect(Object.keys(examples).length).toBeGreaterThan(0);
        }
      }
      expect(body.tags.map((t: { name: string }) => t.name)).toEqual(
        expect.arrayContaining(['Health', 'Products', 'Stock']),
      );
    });
  });
});
