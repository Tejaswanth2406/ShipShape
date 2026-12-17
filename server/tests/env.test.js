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

  it('rejects client URLs that are not origins', () => {
    for (const CLIENT_URL of [
      'https://shipshape.example.com/app',
      'https://shipshape.example.com/?mode=preview',
      'https://user:password@shipshape.example.com',
    ]) {
      expect(() => validateEnvironment({
        ...validEnvironment,
        CLIENT_URL,
      })).toThrow(/CLIENT_URL/);
    }
  });

  it('normalizes a valid client origin', () => {
    expect(validateEnvironment({
      ...validEnvironment,
      CLIENT_URL: 'http://localhost:5173/',
    }).CLIENT_URL).toBe('http://localhost:5173');
  });

  it('rejects a short JWT secret', () => {
    expect(() => validateEnvironment({
      ...validEnvironment,
      JWT_SECRET: 'short',
    })).toThrow(/JWT_SECRET/);
  });

  it('rejects the example JWT secret in production without exposing its value', () => {
    const placeholderSecret = 'replace_with_a_secure_random_secret_of_at_least_32_characters';
    let errorMessage = '';

    try {
      validateEnvironment({
        ...validEnvironment,
        NODE_ENV: 'production',
        JWT_SECRET: placeholderSecret,
      });
    } catch (error) {
      errorMessage = error.message;
    }

    expect(errorMessage).toMatch(/JWT_SECRET/);
    expect(errorMessage).not.toContain(placeholderSecret);
  });

  it('continues to allow the example JWT secret outside production', () => {
    expect(() => validateEnvironment({
      ...validEnvironment,
      NODE_ENV: 'development',
      JWT_SECRET: 'replace_with_a_secure_random_secret_of_at_least_32_characters',
    })).not.toThrow();
  });

  it('accepts a non-placeholder JWT secret in production', () => {
    expect(() => validateEnvironment({
      ...validEnvironment,
      NODE_ENV: 'production',
      JWT_SECRET: 'a-random-production-secret-value-over-32-characters',
    })).not.toThrow();
  });

  it('rejects an invalid JWT expiration duration', () => {
    expect(() => validateEnvironment({
      ...validEnvironment,
      JWT_EXPIRES_IN: 'soon',
    })).toThrow(/JWT_EXPIRES_IN/);
  });
});
