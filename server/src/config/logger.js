import pino from 'pino';
import { env } from './env.js';

export const logger = pino({
  name: 'shipshape-server',
  level: env.LOG_LEVEL,
  redact: [
    'req.headers.authorization',
    'req.body.password',
    'req.body.token',
    'req.body.accessToken',
  ],
});
