import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import pinoHttp from 'pino-http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import healthRoutes from './routes/health.routes.js';
import authRoutes from './modules/auth/auth.routes.js';
import serviceRoutes from './modules/services/service.routes.js';
import releaseRoutes from './modules/releases/release.routes.js';
import incidentRoutes from './modules/incidents/incident.routes.js';
import activityRoutes from './modules/activity/activity.routes.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  if (env.NODE_ENV === 'production') {
    // Trust only the Render load-balancer hop, not the full forwarded-header chain.
    app.set('trust proxy', 1);
  }
  app.use(helmet());
  app.use(cors({
    origin: env.CLIENT_URL,
    credentials: true,
  }));
  app.use(rateLimit({
    windowMs: 60 * 1000,
    limit: 100,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
  }));
  app.use(pinoHttp({ logger }));
  app.use(express.json({ limit: '1mb' }));

  app.use('/api/v1', healthRoutes);
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/services', serviceRoutes);
  app.use('/api/v1/releases', releaseRoutes);
  app.use('/api/v1/incidents', incidentRoutes);
  app.use('/api/v1/activity', activityRoutes);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
