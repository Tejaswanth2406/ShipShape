import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
} from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { createAccessToken } from '../src/utils/accessToken.js';
import Service from '../src/modules/services/service.model.js';
import User from '../src/modules/users/user.model.js';

let mongoServer;
let member;
let admin;
let memberToken;
let adminToken;
const app = createApp();

const serviceInput = {
  name: 'Payments API',
  description: 'Payment processing service',
  repositoryUrl: 'https://github.com/example/payments',
  owner: 'Platform Team',
};

function authenticatedAs(token = memberToken) {
  return { Authorization: `Bearer ${token}` };
}

async function createService(overrides = {}, token = memberToken) {
  return request(app)
    .post('/api/v1/services')
    .set(authenticatedAs(token))
    .send({ ...serviceInput, ...overrides });
}

async function createServiceRecord(overrides = {}, token = memberToken) {
  const response = await createService(overrides, token);
  expect(response.status).toBe(201);
  return response.body.data.service;
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await Promise.all([User.init(), Service.init()]);

  member = await User.create({
    name: 'Service Member',
    email: 'service-member@example.com',
    password: 'service-member-password',
    role: 'member',
  });
  admin = await User.create({
    name: 'Service Admin',
    email: 'service-admin@example.com',
    password: 'service-admin-password',
    role: 'admin',
  });
  memberToken = createAccessToken(member._id.toString());
  adminToken = createAccessToken(admin._id.toString());
});

afterEach(async () => {
  await Service.deleteMany({});
});

afterAll(async () => {
  await Service.deleteMany({});
  await User.deleteMany({});
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('services API', () => {
  it('creates a service successfully with a safe response', async () => {
    const response = await createService();

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      success: true,
      message: 'Service created successfully',
      data: {
        service: {
          name: 'Payments API',
          slug: 'payments-api',
          description: 'Payment processing service',
          repositoryUrl: 'https://github.com/example/payments',
          owner: 'Platform Team',
          status: 'active',
          createdBy: member._id.toString(),
        },
      },
    });
    expect(response.body.data.service.id).toBeTruthy();
    expect(response.body.data.service).not.toHaveProperty('_id');
    expect(response.body.data.service).not.toHaveProperty('__v');
  });

  it('rejects unauthenticated service creation', async () => {
    const response = await request(app)
      .post('/api/v1/services')
      .send(serviceInput);

    expect(response.status).toBe(401);
  });

  it('rejects a missing service name', async () => {
    const { name: _name, ...withoutName } = serviceInput;
    const response = await request(app)
      .post('/api/v1/services')
      .set(authenticatedAs())
      .send(withoutName);

    expect(response.status).toBe(400);
  });

  it('rejects invalid repository URLs', async () => {
    const response = await createService({ repositoryUrl: 'not-a-url' });

    expect(response.status).toBe(400);
  });

  it('rejects overlong service names and descriptions', async () => {
    const longName = await createService({ name: 'S'.repeat(121) });
    const longDescription = await createService({ description: 'd'.repeat(2001) });

    expect(longName.status).toBe(400);
    expect(longDescription.status).toBe(400);
  });

  it('normalizes service names into safe slugs', async () => {
    const response = await createService({ name: '  Billing & Payments  ' });

    expect(response.status).toBe(201);
    expect(response.body.data.service).toMatchObject({
      name: 'Billing & Payments',
      slug: 'billing-payments',
    });
  });

  it('returns a conflict for duplicate service names', async () => {
    await createServiceRecord();

    const duplicate = await createService();

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.message).toBe('A service with this name or slug already exists');
  });

  it('returns a conflict when different names produce the same slug', async () => {
    await createServiceRecord({ name: 'Alpha Beta' });

    const collision = await createService({ name: 'Alpha & Beta' });

    expect(collision.status).toBe(409);
  });

  it('lists services for an authenticated user', async () => {
    await createServiceRecord();
    await createServiceRecord({ name: 'Notifications API' });

    const response = await request(app)
      .get('/api/v1/services')
      .set(authenticatedAs());

    expect(response.status).toBe(200);
    expect(response.body.data.services).toHaveLength(2);
    expect(response.body.data.pagination).toMatchObject({
      page: 1,
      limit: 20,
      total: 2,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });
  });

  it('paginates results and returns pagination metadata', async () => {
    await createServiceRecord({ name: 'First Service' });
    await createServiceRecord({ name: 'Second Service' });
    await createServiceRecord({ name: 'Third Service' });

    const response = await request(app)
      .get('/api/v1/services?page=2&limit=1')
      .set(authenticatedAs());

    expect(response.status).toBe(200);
    expect(response.body.data.services).toHaveLength(1);
    expect(response.body.data.pagination).toMatchObject({
      page: 2,
      limit: 1,
      total: 3,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: true,
    });
  });

  it('filters services by case-insensitive name or description search', async () => {
    await createServiceRecord({ name: 'Notification API' });
    await createServiceRecord({
      name: 'Billing API',
      description: 'Sends notification events',
    });
    await createServiceRecord({ name: 'Searchless API' });

    const response = await request(app)
      .get('/api/v1/services?search=NOTIFICATION')
      .set(authenticatedAs());

    expect(response.status).toBe(200);
    expect(response.body.data.services).toHaveLength(2);
  });

  it('filters services by status', async () => {
    await createServiceRecord({ name: 'Active API' });
    await createServiceRecord({ name: 'Archived API', status: 'archived' });

    const response = await request(app)
      .get('/api/v1/services?status=archived')
      .set(authenticatedAs());

    expect(response.status).toBe(200);
    expect(response.body.data.services).toHaveLength(1);
    expect(response.body.data.services[0].status).toBe('archived');
  });

  it('rejects invalid pagination and filter values', async () => {
    for (const query of [
      'page=0',
      'limit=101',
      `search=${'x'.repeat(101)}`,
      'status=deleted',
    ]) {
      const response = await request(app)
        .get(`/api/v1/services?${query}`)
        .set(authenticatedAs());

      expect(response.status).toBe(400);
    }
  });

  it('retrieves a service by its MongoDB identifier', async () => {
    const created = await createServiceRecord();

    const response = await request(app)
      .get(`/api/v1/services/${created.id}`)
      .set(authenticatedAs());

    expect(response.status).toBe(200);
    expect(response.body.data.service).toMatchObject({
      id: created.id,
      slug: 'payments-api',
      createdBy: member._id.toString(),
    });
  });

  it('rejects an invalid MongoDB identifier', async () => {
    const response = await request(app)
      .get('/api/v1/services/not-an-object-id')
      .set(authenticatedAs());

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Validation failed');
  });

  it('returns 404 for an unknown service', async () => {
    const id = new mongoose.Types.ObjectId().toString();
    const response = await request(app)
      .get(`/api/v1/services/${id}`)
      .set(authenticatedAs());

    expect(response.status).toBe(404);
    expect(response.body.message).toBe('Service not found');
  });

  it('updates allowed service fields', async () => {
    const created = await createServiceRecord();

    const response = await request(app)
      .patch(`/api/v1/services/${created.id}`)
      .set(authenticatedAs())
      .send({
        description: 'Updated description',
        owner: 'Infrastructure Team',
        status: 'archived',
      });

    expect(response.status).toBe(200);
    expect(response.body.data.service).toMatchObject({
      description: 'Updated description',
      owner: 'Infrastructure Team',
      status: 'archived',
      createdBy: member._id.toString(),
    });
  });

  it('regenerates the slug when a service is renamed', async () => {
    const created = await createServiceRecord();

    const response = await request(app)
      .patch(`/api/v1/services/${created.id}`)
      .set(authenticatedAs())
      .send({ name: 'Customer Identity' });

    expect(response.status).toBe(200);
    expect(response.body.data.service).toMatchObject({
      name: 'Customer Identity',
      slug: 'customer-identity',
    });
  });

  it('rejects attempts to modify protected fields', async () => {
    const created = await createServiceRecord();

    for (const protectedField of [
      { createdBy: admin._id.toString() },
      { role: 'admin' },
      { slug: 'forged-slug' },
      { _id: new mongoose.Types.ObjectId().toString() },
      { ownerId: admin._id.toString() },
      { owner: { id: admin._id.toString() } },
    ]) {
      const response = await request(app)
        .patch(`/api/v1/services/${created.id}`)
        .set(authenticatedAs())
        .send(protectedField);

      expect(response.status).toBe(400);
    }

    const unchanged = await request(app)
      .get(`/api/v1/services/${created.id}`)
      .set(authenticatedAs());
    expect(unchanged.body.data.service).toMatchObject({
      createdBy: member._id.toString(),
      slug: 'payments-api',
    });
  });

  it('derives the creator from the authenticated user', async () => {
    const response = await createService({ owner: 'Operations Team' });

    expect(response.status).toBe(201);
    expect(response.body.data.service.createdBy).toBe(member._id.toString());
  });

  it('rejects service deletion by a member', async () => {
    const created = await createServiceRecord();

    const response = await request(app)
      .delete(`/api/v1/services/${created.id}`)
      .set(authenticatedAs());

    expect(response.status).toBe(403);
    expect(response.body.message).toBe('Insufficient permissions');
  });

  it('allows an admin to delete a service', async () => {
    const created = await createServiceRecord();

    const response = await request(app)
      .delete(`/api/v1/services/${created.id}`)
      .set(authenticatedAs(adminToken));

    expect(response.status).toBe(200);
    expect(response.body.data.service.id).toBe(created.id);
    const missing = await request(app)
      .get(`/api/v1/services/${created.id}`)
      .set(authenticatedAs());
    expect(missing.status).toBe(404);
  });

  it('returns 404 when an admin deletes a nonexistent service', async () => {
    const id = new mongoose.Types.ObjectId().toString();

    const response = await request(app)
      .delete(`/api/v1/services/${id}`)
      .set(authenticatedAs(adminToken));

    expect(response.status).toBe(404);
    expect(response.body.message).toBe('Service not found');
  });
});
