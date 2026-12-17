import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import { HealthController } from './health.controller';
import { createTestApp } from '../../../../test/http/create-test-app';

describe('HealthController', () => {
  it('returns the plain payload from the handler', () => {
    expect(new HealthController().check()).toEqual({ status: 'ok' });
  });

  describe('over HTTP', () => {
    let app: NestExpressApplication;

    beforeAll(async () => {
      app = await createTestApp();
    });

    afterAll(async () => {
      await app.close();
    });

    it('GET /api/health returns the envelope with data { status: "ok" }', async () => {
      const response = await request(app.getHttpServer()).get('/api/health').expect(200);
      expect(response.body).toMatchObject({
        status: 200,
        code: 'OK',
        message: 'Solicitud ejecutada correctamente.',
        data: { status: 'ok' },
      });
    });
  });
});
