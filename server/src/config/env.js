import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

if (process.env.NODE_ENV !== 'test') {
  dotenv.config({
    path: fileURLToPath(new URL('../../../.env', import.meta.url)),
  });
}

const clientUrlSchema = z.string().trim().url().superRefine((value, context) => {
  if (!URL.canParse(value)) {
    return;
  }

  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol)
    || url.pathname !== '/'
    || url.search
    || url.hash
    || url.username
    || url.password) {
    context.addIssue({
      code: 'custom',
      message: 'CLIENT_URL must be an HTTP(S) origin without a path, credentials, query, or fragment',
    });
  }
}).transform((value) => new URL(value).origin);

const environmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.string().trim().min(1),
  CLIENT_URL: clientUrlSchema,
  JWT_SECRET: z.string().trim().min(32, 'JWT_SECRET must contain at least 32 characters'),
  JWT_EXPIRES_IN: z.string().trim().regex(
    /^[1-9]\d*(ms|s|m|h|d|w|y)$/i,
    'JWT_EXPIRES_IN must be a positive duration such as 15m',
  ),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
}).superRefine((config, context) => {
  const placeholderSecret = /^(?:replace|change|example|sample|your|placeholder)(?:[_ -]|$)/i;

  if (config.NODE_ENV === 'production' && placeholderSecret.test(config.JWT_SECRET)) {
    context.addIssue({
      code: 'custom',
      path: ['JWT_SECRET'],
      message: 'must not be a placeholder in production',
    });
  }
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
