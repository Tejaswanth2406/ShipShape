import { describe, expect, it } from 'vitest';
import { validateEnvironment } from '../src/config/env.js';

const validEnvironment = {
  NODE_ENV: 'test',
  PORT: '5050',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/shipshape-test',
  CLIENT_URL: 'http://localhost:5173',
  JWT_SECRET: 'test-secret-value-at-least-32-characters',
  JWT_EXPIRES_IN: '15m',
  LOG_LEVEL: 'silent',
};

describe('environment configuration', () => {
  it('accepts a valid environment', () => {
    expect(validateEnvironment(validEnvironment).PORT).toBe(5050);
  });

  it('rejects missing required configuration', () => {
    expect(() => validateEnvironment({
      ...validEnvironment,
      MONGODB_URI: undefined,
    })).toThrow(/Invalid environment configuration/);
  });

  it('rejects an invalid client URL', () => {
    expect(() => validateEnvironment({
      ...validEnvironment,
      CLIENT_URL: 'not-a-url',
    })).toThrow(/CLIENT_URL/);
  });

  it('rejects a short JWT secret', () => {
    expect(() => validateEnvironment({
      ...validEnvironment,
      JWT_SECRET: 'short',
    })).toThrow(/JWT_SECRET/);
  });

  it('rejects an invalid JWT expiration duration', () => {
    expect(() => validateEnvironment({
      ...validEnvironment,
      JWT_EXPIRES_IN: 'soon',
    })).toThrow(/JWT_EXPIRES_IN/);
  });
});
