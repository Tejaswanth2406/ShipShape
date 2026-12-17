import { describe, expect, it, afterEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import express from 'express';
import { createApp } from '../src/app.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

afterEach(() => {
  mongoose.connection.readyState = 0;
});

describe('health API', () => {
  it('returns a successful health response when MongoDB is connected', async () => {
    mongoose.connection.readyState = 1;

    const response = await request(createApp()).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toMatchObject({
      status: 'ok',
      application: 'ShipShape',
      environment: 'test',
      database: 'connected',
    });
    expect(response.body.data.timestamp).toBeTruthy();
  });

  it('returns 503 when MongoDB is unavailable', async () => {
    mongoose.connection.readyState = 0;

    const response = await request(createApp()).get('/api/v1/health');

    expect(response.status).toBe(503);
    expect(response.body.success).toBe(false);
    expect(response.body.data.database).toBe('disconnected');
  });

  it('returns 404 with a consistent error response for unknown routes', async () => {
    const response = await request(createApp()).get('/api/v1/unknown');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      message: expect.stringContaining('Route not found'),
    });
  });

  it('returns a readable centralized error for invalid JSON', async () => {
    const response = await request(createApp())
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{"broken":');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      success: false,
      message: 'Invalid JSON request body',
    });
  });

  it('returns a non-sensitive centralized response for unexpected errors', async () => {
    const app = express();
    app.get('/test-error', () => {
      throw new Error('sensitive implementation detail');
    });
    app.use(errorHandler);

    const response = await request(app).get('/test-error');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      success: false,
      message: 'Internal server error',
    });
  });
});
