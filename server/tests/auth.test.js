import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import User from '../src/modules/users/user.model.js';

let mongoServer;
const app = createApp();
const validRegistration = {
  name: 'Taylor Example',
  email: 'taylor@example.com',
  password: 'a-safe-password',
};

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await User.init();
});

afterEach(async () => {
  await User.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('authentication API', () => {
  it('registers a member and returns a safe profile with an access token', async () => {
    const response = await request(app)
      .post('/api/v1/auth/register')
      .send(validRegistration);

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      success: true,
      message: 'Registration successful',
      data: {
        user: {
          name: 'Taylor Example',
          email: 'taylor@example.com',
          role: 'member',
        },
      },
    });
    expect(response.body.data.user.id).toBeTruthy();
    expect(response.body.data.accessToken).toBeTruthy();
    expect(response.body.data.user).not.toHaveProperty('password');
    expect(response.text).not.toContain(validRegistration.password);
  });

  it('rejects duplicate email addresses regardless of case', async () => {
    await request(app).post('/api/v1/auth/register').send(validRegistration);

    const response = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...validRegistration, email: 'TAYLOR@EXAMPLE.COM' });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe('Email address is already registered');
  });

  it('rejects invalid email addresses', async () => {
    const response = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...validRegistration, email: 'not-an-email' });

    expect(response.status).toBe(400);
  });

  it('rejects requests with missing required fields', async () => {
    const response = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: validRegistration.email });

    expect(response.status).toBe(400);
  });

  it('rejects passwords shorter than eight characters', async () => {
    const response = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...validRegistration, password: 'short' });

    expect(response.status).toBe(400);
  });

  it('stores passwords as bcrypt hashes', async () => {
    await request(app).post('/api/v1/auth/register').send(validRegistration);

    const storedUser = await User.findOne({ email: validRegistration.email }).select('+password');

    expect(storedUser.password).not.toBe(validRegistration.password);
    expect(storedUser.password).toMatch(/^\$2[aby]\$/);
  });

  it('does not allow public registration to assign the admin role', async () => {
    const response = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...validRegistration, role: 'admin' });

    expect(response.status).toBe(201);
    expect(response.body.data.user.role).toBe('member');
    await expect(User.findById(response.body.data.user.id).select('+password'))
      .resolves.toMatchObject({ role: 'member' });
  });

  it('logs in with valid credentials and does not expose a password hash', async () => {
    await request(app).post('/api/v1/auth/register').send(validRegistration);

    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: validRegistration.email, password: validRegistration.password });

    expect(response.status).toBe(200);
    expect(response.body.data.user).toMatchObject({
      email: validRegistration.email,
      role: 'member',
    });
    expect(response.body.data.accessToken).toBeTruthy();
    expect(response.body.data.user).not.toHaveProperty('password');
    const storedUser = await User.findOne({ email: validRegistration.email }).select('+password');
    expect(response.text).not.toContain(storedUser.password);
  });

  it('returns a generic error for an incorrect password', async () => {
    await request(app).post('/api/v1/auth/register').send(validRegistration);

    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: validRegistration.email, password: 'wrong-password' });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Invalid email or password');
  });

  it('returns the same generic error for an unknown email', async () => {
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'unknown@example.com', password: 'a-safe-password' });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Invalid email or password');
  });

  it('returns the authenticated user profile for a valid token', async () => {
    const registration = await request(app)
      .post('/api/v1/auth/register')
      .send(validRegistration);

    const response = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${registration.body.data.accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data.user).toMatchObject({
      id: registration.body.data.user.id,
      name: validRegistration.name,
      email: validRegistration.email,
      role: 'member',
    });
    expect(response.body.data.user).not.toHaveProperty('password');
    const storedUser = await User.findById(registration.body.data.user.id).select('+password');
    expect(response.text).not.toContain(storedUser.password);
  });

  it('rejects a missing authorization token', async () => {
    const response = await request(app).get('/api/v1/auth/me');

    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Authentication required');
  });

  it('rejects an invalid JWT', async () => {
    const response = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer invalid.token.value');

    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Invalid or expired access token');
  });

  it('rejects an expired JWT', async () => {
    const token = jwt.sign({}, env.JWT_SECRET, {
      algorithm: 'HS256',
      subject: new mongoose.Types.ObjectId().toString(),
      expiresIn: -1,
    });
    const response = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Invalid or expired access token');
  });

  it('documents client-side token disposal on logout', async () => {
    const response = await request(app).post('/api/v1/auth/logout');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      message: 'Logged out. Discard the access token on the client.',
      data: null,
    });
  });
});
