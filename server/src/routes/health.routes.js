import { Router } from 'express';
import { env } from '../config/env.js';
import { getDatabaseStatus } from '../config/database.js';

const router = Router();

router.get('/health', (_req, res) => {
  const database = getDatabaseStatus();

  res.status(database.connected ? 200 : 503).json({
    success: database.connected,
    message: database.connected ? 'ShipShape API is healthy' : 'ShipShape API is unavailable',
    data: {
      status: database.connected ? 'ok' : 'degraded',
      application: 'ShipShape',
      environment: env.NODE_ENV,
      timestamp: new Date().toISOString(),
      database: database.status,
    },
  });
});

export default router;
