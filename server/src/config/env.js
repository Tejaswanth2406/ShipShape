import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

dotenv.config({
  path: fileURLToPath(new URL('../../../.env', import.meta.url)),
});

const environmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.string().trim().min(1),
  CLIENT_URL: z.string().trim().url(),
  JWT_SECRET: z.string().trim().min(32, 'JWT_SECRET must contain at least 32 characters'),
  JWT_EXPIRES_IN: z.string().trim().regex(
    /^[1-9]\d*(ms|s|m|h|d|w|y)$/i,
    'JWT_EXPIRES_IN must be a positive duration such as 15m',
  ),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

export function validateEnvironment(input = process.env) {
  const result = environmentSchema.safeParse(input);

  if (!result.success) {
    const issues = result.error.issues.map((issue) => {
      const field = issue.path.join('.') || 'environment';
      return `${field}: ${issue.message}`;
    });

    throw new Error(`Invalid environment configuration:\n- ${issues.join('\n- ')}`);
  }

  return Object.freeze(result.data);
}

export const env = validateEnvironment();
