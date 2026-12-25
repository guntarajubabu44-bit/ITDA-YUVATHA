import request from 'supertest';
import app from '../app.js';
import { parseEnv } from '../config/env.js';

describe('Phase 1 Foundation API', () => {
  describe('GET /api/v1/health', () => {
    it('returns 200 with standard response envelope and health metadata', async () => {
      const res = await request(app).get('/api/v1/health');

      expect(res.status).toBe(200);
      expect(res.body).toEqual(
        expect.objectContaining({
          success: true,
          message: 'Service health check passed',
          errors: null,
          data: expect.objectContaining({
            service: 'YUVATHA AP API',
            environment: 'test',
            status: expect.stringMatching(/^(ok|degraded)$/),
            uptimeSeconds: expect.any(Number),
            timestamp: expect.any(String),
            database: expect.objectContaining({
              status: expect.any(String),
            }),
          }),
        })
      );
      expect(res.headers['x-content-type-options']).toBe('nosniff');
    });
  });

  describe('404 and Error Handling', () => {
    it('returns 404 in standard format for unknown routes', async () => {
      const res = await request(app).get('/api/v1/non-existent-endpoint');

      expect(res.status).toBe(404);
      expect(res.body).toEqual({
        success: false,
        code: 'NOT_FOUND',
        message: 'Route not found: GET /api/v1/non-existent-endpoint',
        data: null,
        errors: null,
      });
    });

    it('returns 400 for malformed JSON payloads', async () => {
      const res = await request(app)
        .post('/api/v1/health')
        .set('Content-Type', 'application/json')
        .send('{"invalidJson": ');

      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        success: false,
        code: 'VALIDATION_ERROR',
        message: 'Malformed JSON request body',
        data: null,
        errors: null,
      });
    });
  });

  describe('Environment Validation', () => {
    it('throws when MONGODB_URI or JWT secrets are missing in production', () => {
      expect(() =>
        parseEnv({
          NODE_ENV: 'production',
        })
      ).toThrow(/Environment validation failed/);
    });

    it('parses valid development config with comma-separated CORS origins', () => {
      const parsed = parseEnv({
        NODE_ENV: 'development',
        PORT: '5050',
        CORS_ORIGIN: 'http://localhost:3000, https://yuvatha.ap.gov.in',
        MONGODB_URI: 'mongodb://127.0.0.1:27017/yuvatha_ap',
        JWT_ACCESS_SECRET: 'super_secret_access_key_123456',
        JWT_REFRESH_SECRET: 'super_secret_refresh_key_123456',
      });

      expect(parsed.port).toBe(5050);
      expect(parsed.corsOrigins).toEqual(['http://localhost:3000', 'https://yuvatha.ap.gov.in']);
      expect(parsed.mongo.failFast).toBe(false);
    });
  });
});
