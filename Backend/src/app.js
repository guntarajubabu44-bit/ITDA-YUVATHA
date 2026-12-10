import path from 'node:path';
import compression from 'compression';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { i18nMiddleware } from './middlewares/i18n.middleware.js';
import { notFoundHandler } from './middlewares/notFound.js';
import { apiRateLimiter } from './middlewares/rateLimiter.js';
import { requestLogger } from './middlewares/requestLogger.js';
import { sanitizeRequest } from './middlewares/sanitize.middleware.js';
import apiV1Routes from './routes/index.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.set('etag', 'weak');

  // Security headers & gzip compression for lightweight mobile payloads
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
        },
      },
    })
  );
  app.use(compression());

  // CORS configuration for web & mobile clients
  app.use(
    cors({
      origin: env.corsOrigins,
      credentials: env.corsOrigins !== '*',
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'Accept-Language',
        'X-Language',
        'X-Requested-With',
      ],
    })
  );

  // Body parsers with strict size & parameter limits
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb', parameterLimit: 100 }));

  // Input sanitization (NoSQL operator stripping & XSS scrubbing) and i18n (te/en)
  app.use(sanitizeRequest);
  app.use(i18nMiddleware);

  // HTTP request logging
  app.use(requestLogger);

  // Static local uploads (safe fallback when Cloudinary/S3 are not configured)
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

  // Rate limiting on API routes
  app.use(env.apiPrefix, apiRateLimiter);

  // Versioned API routes (/api/v1)
  app.use(env.apiPrefix, apiV1Routes);

  // 404 and centralized error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();

export default app;
