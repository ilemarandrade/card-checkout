import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import { createTestApp } from '../../../../test/http/create-test-app';

describe('rate limit', () => {
  let app: NestExpressApplication;
  let spy: jest.SpyInstance;

  beforeEach(async () => {
    spy = jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
    app = await createTestApp();
  });

  afterEach(async () => {
    await app.close();
    spy.mockRestore();
  });

  const hit = (ip?: string) => {
    const req = request(app.getHttpServer()).get('/api/health');
    return ip ? req.set('X-Forwarded-For', ip) : req;
  };

  it('answers 429 RATE_LIMITED with Retry-After on the 61st request', async () => {
    for (let i = 0; i < 60; i += 1) await hit().expect(200);
    const res = await hit().expect(429);
    expect(res.body).toMatchObject({
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Demasiadas solicitudes. Intenta de nuevo en un momento.',
      data: null,
    });
    expect(Object.keys(res.body)).toEqual(['status', 'meta', 'code', 'message', 'data']);
    expect(res.headers['retry-after']).toBeDefined();
    expect(res.headers['content-type']).toMatch(/application\/json/);
  });

  it('counts per client ip behind one proxy hop', async () => {
    for (let i = 0; i < 31; i += 1) await hit('203.0.113.1').expect(200);
    for (let i = 0; i < 30; i += 1) await hit('203.0.113.2').expect(200);
  });
});
