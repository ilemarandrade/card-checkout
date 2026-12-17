import { NestExpressApplication } from '@nestjs/platform-express';
import request, { Response } from 'supertest';

import { createTestApp, TEST_CORS_ORIGIN } from '../../../../test/http/create-test-app';
import { ProbeController } from '../../../../test/http/probe.controller';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ID = '6f1c2a9e-3b7d-4e2a-9c1f-8a0b5d7e4c21';

type LogLine = Record<string, unknown>;

describe('HTTP base', () => {
  let app: NestExpressApplication;
  let lines: LogLine[];
  let spy: jest.SpyInstance;

  beforeAll(async () => {
    app = await createTestApp({ controllers: [ProbeController] });
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    lines = [];
    spy = jest.spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => {
      try {
        lines.push(JSON.parse(String(chunk)) as LogLine);
      } catch {
        // not a log line
      }
      return true;
    });
  });

  afterEach(() => spy.mockRestore());

  const http = () => request(app.getHttpServer());

  function expectEnvelope(res: Response): void {
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(Object.keys(res.body)).toEqual(['status', 'meta', 'code', 'message', 'data']);
    expect(res.body.status).toBe(res.status);
    expect(res.body.meta.traceId).toMatch(UUID);
    expect(res.headers['x-trace-id']).toBe(res.body.meta.traceId);
  }

  describe('success', () => {
    it('GET /api/health answers with the envelope', async () => {
      const res = await http().get('/api/health').expect(200);
      expectEnvelope(res);
      expect(res.body).toMatchObject({
        code: 'OK',
        message: 'Solicitud ejecutada correctamente.',
        data: { status: 'ok' },
      });
      expect(res.body.meta).not.toHaveProperty('pagination');
    });

    it('uses a custom message and null for an empty result', async () => {
      const custom = await http().get('/api/__probe/message').expect(200);
      expect(custom.body.message).toBe('Mensaje propio.');
      const empty = await http().get('/api/__probe/empty').expect(200);
      expect(empty.body.data).toBeNull();
    });

    it('moves a Paginated result to data and meta.pagination', async () => {
      const res = await http().get('/api/__probe/page?page=2&limit=5').expect(200);
      expectEnvelope(res);
      expect(res.body.data).toHaveLength(5);
      expect(res.body.meta.pagination).toEqual({
        page: 2,
        limit: 5,
        total: 100,
        totalPages: 20,
        hasNext: true,
      });
    });

    it('applies the pagination defaults', async () => {
      const res = await http().get('/api/__probe/page').expect(200);
      expect(res.body.meta.pagination).toMatchObject({ page: 1, limit: 10 });
    });
  });

  describe('traceId', () => {
    it('respects a valid X-Trace-Id', async () => {
      const res = await http().get('/api/health').set('X-Trace-Id', ID).expect(200);
      expect(res.body.meta.traceId).toBe(ID);
      expect(res.headers['x-trace-id']).toBe(ID);
    });

    it('generates a new id when the header is not a UUID', async () => {
      const res = await http().get('/api/health').set('X-Trace-Id', 'not-a-uuid').expect(200);
      expect(res.body.meta.traceId).not.toBe('not-a-uuid');
      expect(res.body.meta.traceId).toMatch(UUID);
    });
  });

  describe('errors', () => {
    it.each(['limit=51', 'limit=0', 'page=0', 'page=abc'])(
      'rejects ?%s with VALIDATION in Spanish',
      async (query) => {
        const res = await http().get(`/api/__probe/page?${query}`).expect(400);
        expectEnvelope(res);
        expect(res.body.code).toBe('VALIDATION');
        expect(res.body.message).toBe('La solicitud tiene datos inválidos.');
        expect(res.body.data.errors[0].field).toBe(query.split('=')[0]);
        expect(res.body.data.errors[0].message).not.toMatch(/must|should/);
      },
    );

    it('uses the exact Spanish messages for limit and page', async () => {
      const limit = await http().get('/api/__probe/page?limit=51').expect(400);
      expect(limit.body.data.errors[0].message).toBe('limit debe estar entre 1 y 50');
      const page = await http().get('/api/__probe/page?page=0').expect(400);
      expect(page.body.data.errors[0].message).toBe('page debe ser mayor o igual a 1');
    });

    it('rejects undeclared query params in Spanish', async () => {
      const res = await http().get('/api/__probe/page?extra=1').expect(400);
      expect(res.body.data.errors).toEqual([
        { field: 'extra', message: 'extra no está permitido' },
      ]);
    });

    it('rejects an invalid uuid on field id', async () => {
      const res = await http().get('/api/__probe/item/not-a-uuid').expect(400);
      expectEnvelope(res);
      expect(res.body.code).toBe('VALIDATION');
      expect(res.body.data.errors[0].field).toBe('id');
      expect(res.body.data.errors[0].message).toBe('id debe ser un UUID');
      await http().get(`/api/__probe/item/${ID}`).expect(200);
    });

    it('maps PRODUCT_NOT_FOUND to 404', async () => {
      const res = await http().get('/api/__probe/domain/PRODUCT_NOT_FOUND').expect(404);
      expectEnvelope(res);
      expect(res.body).toMatchObject({
        code: 'PRODUCT_NOT_FOUND',
        message: 'El producto no existe.',
        data: null,
      });
    });

    it('maps VALIDATION domain errors to 400', async () => {
      const res = await http().get('/api/__probe/domain/VALIDATION').expect(400);
      expect(res.body).toMatchObject({ code: 'VALIDATION', data: null });
    });

    it('hides internals on a 500 and logs the stack with the traceId', async () => {
      const res = await http().get('/api/__probe/boom').expect(500);
      expectEnvelope(res);
      expect(res.body).toMatchObject({
        code: 'INTERNAL',
        message: 'Ocurrió un error inesperado.',
        data: null,
      });
      expect(JSON.stringify(res.body)).not.toContain('db down secret');
      expect(JSON.stringify(res.body)).not.toContain('at ');
      const log = lines.find((l) => l.path === '/api/__probe/boom');
      expect(log).toMatchObject({
        level: 'error',
        traceId: res.body.meta.traceId,
        status: 500,
        error: { name: 'Error', message: 'db down secret' },
      });
      expect(String(log?.stack)).toContain('db down secret');
    });

    it('answers 404 NOT_FOUND for unknown routes', async () => {
      const res = await http().get('/api/nope').expect(404);
      expectEnvelope(res);
      expect(res.body).toMatchObject({
        code: 'NOT_FOUND',
        message: 'El recurso no existe.',
        data: null,
      });
    });

    it('answers 404 NOT_FOUND for a known route with another method', async () => {
      const res = await http().post('/api/health').expect(404);
      expect(res.body.code).toBe('NOT_FOUND');
    });

    it('answers INVALID_JSON for a malformed body', async () => {
      const res = await http()
        .post('/api/__probe/echo')
        .set('Content-Type', 'application/json')
        .send('{mal json')
        .expect(400);
      expectEnvelope(res);
      expect(res.body).toMatchObject({ code: 'INVALID_JSON', data: null });
    });

    it('answers PAYLOAD_TOO_LARGE for a body over the limit', async () => {
      const res = await http()
        .post('/api/__probe/echo')
        .set('Content-Type', 'application/json')
        .send(JSON.stringify({ blob: 'x'.repeat(200_000) }))
        .expect(413);
      expectEnvelope(res);
      expect(res.body.code).toBe('PAYLOAD_TOO_LARGE');
    });

    it('answers HTTP_ERROR for any other 4xx HttpException', async () => {
      const res = await http().get('/api/__probe/forbidden').expect(403);
      expectEnvelope(res);
      expect(res.body).toMatchObject({
        code: 'HTTP_ERROR',
        message: 'No pudimos procesar la solicitud.',
        data: null,
      });
    });
  });

  describe('logs', () => {
    it('writes a request line for a 200', async () => {
      const res = await http().get('/api/health').expect(200);
      const log = lines.find((l) => l.path === '/api/health');
      expect(log).toMatchObject({
        level: 'info',
        traceId: res.body.meta.traceId,
        method: 'GET',
        status: 200,
        message: 'request completed',
      });
      expect(typeof log?.durationMs).toBe('number');
    });

    it('warns on 4xx without the query string', async () => {
      await http().get('/api/nope?email=a@b.co').expect(404);
      const log = lines.find((l) => l.status === 404);
      expect(log?.level).toBe('warn');
      expect(log?.path).toBe('/api/nope');
      expect(JSON.stringify(lines)).not.toContain('a@b.co');
    });

    it('puts the traceId on logs written inside a request', async () => {
      const res = await http().get('/api/__probe/log').expect(200);
      const inner = lines.find((l) => l.message === 'inside the request');
      expect(inner?.traceId).toBe(res.body.meta.traceId);
    });

    it('keeps the traceId after the body parser on a POST', async () => {
      const res = await http().post('/api/__probe/echo').send({ a: 1 }).expect(201);
      const inner = lines.find((l) => l.message === 'inside a post');
      expect(inner?.traceId).toBe(res.body.meta.traceId);
    });
  });

  describe('security', () => {
    it('sets helmet and rate-limit headers', async () => {
      const res = await http().get('/api/health').expect(200);
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-ratelimit-limit']).toBe('60');
    });

    it('allows the configured origin and exposes X-Trace-Id', async () => {
      const res = await http().get('/api/health').set('Origin', TEST_CORS_ORIGIN).expect(200);
      expect(res.headers['access-control-allow-origin']).toBe(TEST_CORS_ORIGIN);
      expect(res.headers['access-control-expose-headers']).toContain('X-Trace-Id');
    });

    it('omits CORS headers for other origins', async () => {
      const res = await http().get('/api/health').set('Origin', 'http://evil.test').expect(200);
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    });

    it('accepts a preflight with the custom headers', async () => {
      const res = await http()
        .options('/api/health')
        .set('Origin', TEST_CORS_ORIGIN)
        .set('Access-Control-Request-Method', 'GET')
        .set('Access-Control-Request-Headers', 'x-trace-id, idempotency-key')
        .expect(204);
      expect(res.headers['access-control-allow-origin']).toBe(TEST_CORS_ORIGIN);
      expect(res.headers['access-control-allow-headers']).toMatch(/idempotency-key/i);
    });
  });

  describe('swagger', () => {
    it('documents /api/health as an envelope', async () => {
      const res = await http().get('/api/docs-json').expect(200);
      const op = res.body.paths['/api/health'].get;
      expect(op.operationId).toBe('Health_check');
      expect(op.responses['200'].content['application/json'].schema.properties.data.$ref).toContain(
        'HealthDto',
      );
      expect(op.responses['429'].headers['Retry-After']).toBeDefined();
      expect(op.responses['500'].content['application/json'].examples.internalError).toBeDefined();
    });

    it('serves the UI as HTML', async () => {
      const res = await http().get('/api/docs').redirects(1).expect(200);
      expect(res.headers['content-type']).toMatch(/html/);
    });
  });
});
