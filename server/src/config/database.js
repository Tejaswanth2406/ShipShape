import mongoose from 'mongoose';
import { logger } from './logger.js';

export function getDatabaseStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };

  return {
    connected: mongoose.connection.readyState === 1,
    status: states[mongoose.connection.readyState] || 'unknown',
  };
}

export async function connectDatabase(uri) {
  mongoose.connection.on('connected', () => {
    logger.info('MongoDB connection established');
  });
  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB connection disconnected');
  });
  mongoose.connection.on('error', (error) => {
    logger.error({ errorName: error?.name }, 'MongoDB connection error');
  });

  await mongoose.connect(uri);
  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
