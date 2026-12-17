import http from 'node:http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { connectDatabase, disconnectDatabase, getDatabaseStatus } from './config/database.js';
import { createApp } from './app.js';

let server;
let shuttingDown = false;

async function start() {
  try {
    await connectDatabase(env.MONGODB_URI);

    if (!getDatabaseStatus().connected) {
      throw new Error('MongoDB connection was not established');
    }

    const app = createApp();
    server = http.createServer(app);

    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(env.PORT, () => resolve());
    });

    logger.info({ port: env.PORT }, 'ShipShape server started');
  } catch (error) {
    logger.error({ errorName: error?.name }, 'ShipShape server failed to start');
    await disconnectDatabase();
    process.exitCode = 1;
  }
}

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;

  logger.info({ signal }, 'Graceful shutdown started');

  if (server) {
    await new Promise((resolve) => server.close(() => resolve()));
  }

  await disconnectDatabase();
  logger.info('Graceful shutdown completed');
  process.exit(0);
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));

start();
