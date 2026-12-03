import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { env } from './config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
import { checkDatabaseHealth } from './config/db.js';
import { csrfProtection } from './middleware/csrf.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

import authRoutes from './modules/auth/routes.js';
import contentRoutes from './modules/content/routes.js';
import leadsRoutes from './modules/leads/routes.js';
import projectsRoutes from './modules/projects/routes.js';
import billingRoutes from './modules/billing/routes.js';
import portalRoutes from './modules/portal/routes.js';
import notificationsRoutes from './modules/notifications/routes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  // Security Headers (NFR Keamanan)
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  // Strict CORS with credentials
  const allowedOrigins = env.frontendUrl.split(',').map((s) => s.trim());
  app.use(
    cors({
      origin(origin, cb) {
        if (!origin || allowedOrigins.includes(origin) || !env.isProd) {
          return cb(null, true);
        }
        return cb(new Error('Origin tidak diizinkan oleh kebijakan CORS.'));
      },
      credentials: true,
    })
  );

  app.use(morgan(env.isProd ? 'combined' : 'dev'));
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(cookieParser());
  app.use(csrfProtection);
  app.use('/api', apiLimiter);

  // Friendly API root info in dev mode (sebelum SPA production serving)
  if (!env.isProd && process.env.SERVE_FRONTEND !== 'true') {
    app.get('/', (_req, res) => {
      res.json({
        status: 'ok',
        message: `${env.appName} Backend API berjalan normal.`,
        bukaWebsiteDi: env.frontendUrl,
        healthCheck: `${env.publicApiUrl}/api/health`,
      });
    });
  }

  // Healthcheck & SEO root routes
  app.get('/api/health', async (_req, res) => {
    try {
      const db = await checkDatabaseHealth();
      res.json({
        status: 'ok',
        app: env.appName,
        midtransMode: env.midtrans.isSimulationMode ? 'simulation' : env.midtrans.isProduction ? 'production' : 'sandbox',
        database: 'connected',
        serverTime: db.server_time,
      });
    } catch (err) {
      res.status(503).json({
        status: 'degraded',
        database: 'disconnected',
        error: err.message,
      });
    }
  });

  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain');
    res.send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /portal\nSitemap: ${env.publicApiUrl}/api/content/sitemap.xml\n`);
  });

  // 6 Modular Monolith API Domains (sesuai diagram arsitektur PRD)
  app.use('/api/auth', authRoutes);
  app.use('/api/content', contentRoutes);
  app.use('/api/leads', leadsRoutes);
  app.use('/api/projects', projectsRoutes);
  app.use('/api/billing', billingRoutes);
  app.use('/api/portal', portalRoutes);
  app.use('/api/notifications', notificationsRoutes);

  // Production single-server SPA serving (jika frontend/dist tersedia pada NODE_ENV=production)
  const frontendDist = path.resolve(__dirname, '../../frontend/dist');
  if ((env.isProd || process.env.SERVE_FRONTEND === 'true') && fs.existsSync(path.join(frontendDist, 'index.html'))) {
    app.use(express.static(frontendDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(frontendDist, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
