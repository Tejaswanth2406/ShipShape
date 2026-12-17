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
import Release from '../src/modules/releases/release.model.js';
import Service from '../src/modules/services/service.model.js';
import User from '../src/modules/users/user.model.js';

let mongoServer;
let creator;
let otherMember;
let admin;
let primaryService;
let secondaryService;
let creatorToken;
let otherMemberToken;
let adminToken;
const app = createApp();
const defaultRelease = {
  version: '1.0.0',
  description: 'First production release',
};

function auth(token = creatorToken) {
  return { Authorization: `Bearer ${token}` };
}

async function createRelease(overrides = {}, token = creatorToken) {
  return request(app)
    .post('/api/v1/releases')
    .set(auth(token))
    .send({
      service: primaryService._id.toString(),
      ...defaultRelease,
      ...overrides,
    });
}

async function createReleaseRecord(overrides = {}, token = creatorToken) {
  const response = await createRelease(overrides, token);
  expect(response.status).toBe(201);
  return response.body.data.release;
}

async function addChecklistItem(releaseId, item = {}, token = creatorToken) {
  return request(app)
    .post(`/api/v1/releases/${releaseId}/checklist`)
    .set(auth(token))
    .send({ title: 'Run automated tests', ...item });
}

async function transition(releaseId, status, token = creatorToken) {
  return request(app)
    .post(`/api/v1/releases/${releaseId}/transition`)
    .set(auth(token))
    .send({ status });
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await Promise.all([User.init(), Service.init(), Release.init()]);

  creator = await User.create({
    name: 'Release Creator',
    email: 'release-creator@example.com',
    password: 'release-creator-password',
    role: 'member',
  });
  otherMember = await User.create({
    name: 'Other Member',
    email: 'release-other@example.com',
    password: 'release-other-password',
    role: 'member',
  });
  admin = await User.create({
    name: 'Release Admin',
    email: 'release-admin@example.com',
    password: 'release-admin-password',
    role: 'admin',
  });
  primaryService = await Service.create({
    name: 'Release Primary Service',
    slug: 'release-primary-service',
    createdBy: creator._id,
  });
  secondaryService = await Service.create({
    name: 'Release Secondary Service',
    slug: 'release-secondary-service',
    createdBy: creator._id,
  });
  creatorToken = createAccessToken(creator._id.toString());
  otherMemberToken = createAccessToken(otherMember._id.toString());
  adminToken = createAccessToken(admin._id.toString());
});

afterEach(async () => {
  await Release.deleteMany({});
});

afterAll(async () => {
  await Release.deleteMany({});
  await Service.deleteMany({});
  await User.deleteMany({});
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('releases API', () => {
  it('creates a draft release with creator-derived ownership and readiness metadata', async () => {
    const response = await createRelease({
      createdBy: admin._id.toString(),
      readiness: { score: 100, isReady: true },
    });

    expect(response.status).toBe(400);

    const created = await createReleaseRecord();
    expect(created).toMatchObject({
      service: primaryService._id.toString(),
      version: '1.0.0',
      status: 'draft',
      createdBy: creator._id.toString(),
      readiness: {
        score: 0,
        isReady: false,
        status: 'in_progress',
        summary: { totalChecks: 0 },
      },
    });
    expect(created).not.toHaveProperty('_id');
    expect(created).not.toHaveProperty('__v');
  });

  it('rejects unauthenticated release creation', async () => {
    const response = await request(app)
      .post('/api/v1/releases')
      .send({ service: primaryService._id.toString(), version: '2.0.0' });

    expect(response.status).toBe(401);
  });

  it('rejects release creation for services with archived status', async () => {
    const archivedService = await Service.create({
      name: 'Release Archived Service',
      slug: 'release-archived-service',
      status: 'archived',
      createdBy: creator._id,
    });

    const response = await createRelease({ service: archivedService._id.toString() });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe('Cannot create a release for an archived service');
  });

  it('rejects malformed or nonexistent service references', async () => {
    const malformed = await createRelease({ service: 'not-an-object-id' });
    const missing = await createRelease({
      service: new mongoose.Types.ObjectId().toString(),
    });

    expect(malformed.status).toBe(400);
    expect(missing.status).toBe(404);
    expect(missing.body.message).toBe('Service not found');
  });

  it('rejects invalid version and description boundaries', async () => {
    const emptyVersion = await createRelease({ version: '   ' });
    const longVersion = await createRelease({ version: 'v'.repeat(101) });
    const longDescription = await createRelease({ description: 'd'.repeat(2001) });

    expect(emptyVersion.status).toBe(400);
    expect(longVersion.status).toBe(400);
    expect(longDescription.status).toBe(400);
  });

  it('rejects duplicate versions for the same service', async () => {
    await createReleaseRecord();

    const duplicate = await createRelease();

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.message).toBe(
      'A release with this version already exists for the service',
    );
  });

  it('allows the same version on a different service', async () => {
    await createReleaseRecord();

    const response = await createRelease({
      service: secondaryService._id.toString(),
    });

    expect(response.status).toBe(201);
  });

  it('lists and filters releases with pagination', async () => {
    await createReleaseRecord({ description: 'Alpha feature work' });
    await createReleaseRecord({
      service: secondaryService._id.toString(),
      version: '2.0.0',
      description: 'Beta feature work',
    });

    const list = await request(app)
      .get('/api/v1/releases?page=1&limit=1')
      .set(auth());
    const serviceFilter = await request(app)
      .get(`/api/v1/releases?service=${primaryService._id}`)
      .set(auth());
    const statusFilter = await request(app)
      .get('/api/v1/releases?status=draft')
      .set(auth());
    const searchFilter = await request(app)
      .get('/api/v1/releases?search=Beta')
      .set(auth());

    expect(list.status).toBe(200);
    expect(list.body.data.releases).toHaveLength(1);
    expect(list.body.data.pagination).toMatchObject({
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2,
      hasNextPage: true,
      hasPreviousPage: false,
    });
    expect(serviceFilter.body.data.releases).toHaveLength(1);
    expect(statusFilter.body.data.releases).toHaveLength(2);
    expect(searchFilter.body.data.releases[0].description).toBe('Beta feature work');
  });

  it('rejects invalid release list filters', async () => {
    const response = await request(app)
      .get('/api/v1/releases?status=unknown')
      .set(auth());

    expect(response.status).toBe(400);
  });

  it('gets release details by identifier', async () => {
    const created = await createReleaseRecord();

    const response = await request(app)
      .get(`/api/v1/releases/${created.id}`)
      .set(auth(otherMemberToken));

    expect(response.status).toBe(200);
    expect(response.body.data.release.id).toBe(created.id);
  });

  it('rejects malformed release identifiers and returns 404 for missing releases', async () => {
    const malformed = await request(app)
      .get('/api/v1/releases/not-an-id')
      .set(auth());
    const missing = await request(app)
      .get(`/api/v1/releases/${new mongoose.Types.ObjectId()}`)
      .set(auth());

    expect(malformed.status).toBe(400);
    expect(missing.status).toBe(404);
  });

  it('updates permitted descriptive fields', async () => {
    const created = await createReleaseRecord();

    const response = await request(app)
      .patch(`/api/v1/releases/${created.id}`)
      .set(auth())
      .send({ version: '1.0.1', description: 'Updated release notes' });

    expect(response.status).toBe(200);
    expect(response.body.data.release).toMatchObject({
      version: '1.0.1',
      description: 'Updated release notes',
      status: 'draft',
      createdBy: creator._id.toString(),
    });
  });

  it('rejects protected or empty release updates', async () => {
    const created = await createReleaseRecord();

    for (const body of [
      { createdBy: admin._id.toString() },
      { status: 'ready' },
      { readiness: { score: 100, isReady: true } },
      { service: secondaryService._id.toString() },
      {},
    ]) {
      const response = await request(app)
        .patch(`/api/v1/releases/${created.id}`)
        .set(auth())
        .send(body);

      expect(response.status).toBe(400);
    }
  });

  it('rejects modifications by a non-creator member but allows an admin', async () => {
    const created = await createReleaseRecord();

    const forbidden = await request(app)
      .patch(`/api/v1/releases/${created.id}`)
      .set(auth(otherMemberToken))
      .send({ description: 'Unauthorized change' });
    const adminUpdate = await request(app)
      .patch(`/api/v1/releases/${created.id}`)
      .set(auth(adminToken))
      .send({ description: 'Admin change' });

    expect(forbidden.status).toBe(403);
    expect(adminUpdate.status).toBe(200);
  });

  it('adds checklist items as pending required checks by default', async () => {
    const release = await createReleaseRecord();

    const response = await addChecklistItem(release.id, { description: 'CI suite' });

    expect(response.status).toBe(201);
    expect(response.body.data.release.checklist[0]).toMatchObject({
      title: 'Run automated tests',
      description: 'CI suite',
      required: true,
      status: 'pending',
      updatedBy: creator._id.toString(),
    });
    expect(response.body.data.release.readiness.summary).toMatchObject({
      totalChecks: 1,
      pendingChecks: 1,
      incompleteRequiredChecks: 1,
    });
  });

  it('updates checklist status and recalculates readiness', async () => {
    const release = await createReleaseRecord();
    const createdItem = await addChecklistItem(release.id);
    const itemId = createdItem.body.data.release.checklist[0].id;

    const response = await request(app)
      .patch(`/api/v1/releases/${release.id}/checklist/${itemId}`)
      .set(auth())
      .send({ status: 'passed', notes: 'All checks passed' });

    expect(response.status).toBe(200);
    expect(response.body.data.release.checklist[0]).toMatchObject({
      status: 'passed',
      notes: 'All checks passed',
      updatedBy: creator._id.toString(),
    });
    expect(response.body.data.release.readiness).toMatchObject({
      score: 100,
      isReady: true,
      status: 'ready',
    });
  });

  it('moves a ready release back to in_progress when readiness is invalidated', async () => {
    const release = await createReleaseRecord();
    const itemResponse = await addChecklistItem(release.id);
    const itemId = itemResponse.body.data.release.checklist[0].id;
    await request(app)
      .patch(`/api/v1/releases/${release.id}/checklist/${itemId}`)
      .set(auth())
      .send({ status: 'passed' });
    await transition(release.id, 'in_progress');
    await transition(release.id, 'ready');

    const failed = await request(app)
      .patch(`/api/v1/releases/${release.id}/checklist/${itemId}`)
      .set(auth())
      .send({ status: 'failed' });

    expect(failed.status).toBe(200);
    expect(failed.body.data.release.status).toBe('in_progress');
    expect(failed.body.data.release.readiness).toMatchObject({
      isReady: false,
      status: 'blocked',
      summary: { failedRequiredChecks: 1 },
    });
  });

  it('removes checklist items and recalculates readiness', async () => {
    const release = await createReleaseRecord();
    const createdItem = await addChecklistItem(release.id);
    const itemId = createdItem.body.data.release.checklist[0].id;

    const response = await request(app)
      .delete(`/api/v1/releases/${release.id}/checklist/${itemId}`)
      .set(auth());

    expect(response.status).toBe(200);
    expect(response.body.data.release.checklist).toHaveLength(0);
    expect(response.body.data.release.readiness).toMatchObject({
      score: 0,
      isReady: false,
    });
  });

  it('rejects checklist status mass assignment fields', async () => {
    const release = await createReleaseRecord();
    const createdItem = await addChecklistItem(release.id);
    const itemId = createdItem.body.data.release.checklist[0].id;

    const response = await request(app)
      .patch(`/api/v1/releases/${release.id}/checklist/${itemId}`)
      .set(auth())
      .send({ status: 'passed', updatedBy: admin._id.toString() });

    expect(response.status).toBe(400);
  });

  it('adds blockers using the authenticated creator', async () => {
    const release = await createReleaseRecord();

    const response = await request(app)
      .post(`/api/v1/releases/${release.id}/blockers`)
      .set(auth())
      .send({
        title: 'Critical database issue',
        severity: 'critical',
        createdBy: admin._id.toString(),
        status: 'resolved',
      });

    expect(response.status).toBe(400);
    const added = await request(app)
      .post(`/api/v1/releases/${release.id}/blockers`)
      .set(auth())
      .send({ title: 'Critical database issue', severity: 'critical' });

    expect(added.status).toBe(201);
    expect(added.body.data.release.blockers[0]).toMatchObject({
      title: 'Critical database issue',
      severity: 'critical',
      status: 'open',
      createdBy: creator._id.toString(),
    });
  });

  it('rejects invalid blocker severity and repeated resolution', async () => {
    const release = await createReleaseRecord();
    const invalid = await request(app)
      .post(`/api/v1/releases/${release.id}/blockers`)
      .set(auth())
      .send({ title: 'Unknown severity', severity: 'urgent' });
    const created = await request(app)
      .post(`/api/v1/releases/${release.id}/blockers`)
      .set(auth())
      .send({ title: 'Temporary outage', severity: 'high' });
    const blockerId = created.body.data.release.blockers[0].id;
    await request(app)
      .patch(`/api/v1/releases/${release.id}/blockers/${blockerId}/resolve`)
      .set(auth())
      .send({});
    const repeated = await request(app)
      .patch(`/api/v1/releases/${release.id}/blockers/${blockerId}/resolve`)
      .set(auth())
      .send({});

    expect(invalid.status).toBe(400);
    expect(repeated.status).toBe(409);
  });

  it('prevents readiness with critical blockers and restores it when resolved', async () => {
    const release = await createReleaseRecord();
    const checklist = await addChecklistItem(release.id);
    const itemId = checklist.body.data.release.checklist[0].id;
    await request(app)
      .patch(`/api/v1/releases/${release.id}/checklist/${itemId}`)
      .set(auth())
      .send({ status: 'passed' });
    await transition(release.id, 'in_progress');

    const blockerResponse = await request(app)
      .post(`/api/v1/releases/${release.id}/blockers`)
      .set(auth())
      .send({ title: 'Production outage', severity: 'critical' });
    const blockerId = blockerResponse.body.data.release.blockers[0].id;
    expect(blockerResponse.body.data.release.readiness).toMatchObject({
      isReady: false,
      status: 'blocked',
      score: 100,
    });

    const readyWhileBlocked = await transition(release.id, 'ready');
    expect(readyWhileBlocked.status).toBe(409);

    const resolved = await request(app)
      .patch(`/api/v1/releases/${release.id}/blockers/${blockerId}/resolve`)
      .set(auth())
      .send({});
    expect(resolved.status).toBe(200);
    expect(resolved.body.data.release.blockers[0]).toMatchObject({
      status: 'resolved',
      resolvedBy: creator._id.toString(),
    });
    expect(resolved.body.data.release.blockers[0].resolvedAt).toBeTruthy();
    expect(resolved.body.data.release.readiness.isReady).toBe(true);

    const ready = await transition(release.id, 'ready');
    expect(ready.status).toBe(200);
    expect(ready.body.data.release.status).toBe('ready');
  });

  it('explicitly evaluates and persists readiness', async () => {
    const release = await createReleaseRecord();

    const response = await request(app)
      .post(`/api/v1/releases/${release.id}/evaluate`)
      .set(auth())
      .send({});

    expect(response.status).toBe(200);
    expect(response.body.data.release.readiness).toMatchObject({
      score: 0,
      isReady: false,
      status: 'in_progress',
    });
    expect(response.body.data.release.readiness.evaluatedAt).toBeTruthy();
  });

  it('rejects invalid transitions and direct status changes', async () => {
    const release = await createReleaseRecord();

    const directUpdate = await request(app)
      .patch(`/api/v1/releases/${release.id}`)
      .set(auth())
      .send({ status: 'ready' });
    const invalidTransition = await transition(release.id, 'deployed');
    const prematureReady = await transition(release.id, 'in_progress');
    const notReady = await transition(release.id, 'ready');

    expect(directUpdate.status).toBe(400);
    expect(invalidTransition.status).toBe(409);
    expect(prematureReady.status).toBe(200);
    expect(notReady.status).toBe(409);
  });

  it('deploys only from ready and treats deployed releases as terminal', async () => {
    const release = await createReleaseRecord();
    const beforeReady = await transition(release.id, 'in_progress');
    const prematureDeployment = await transition(release.id, 'deployed');
    const itemResponse = await addChecklistItem(release.id);
    const itemId = itemResponse.body.data.release.checklist[0].id;
    await request(app)
      .patch(`/api/v1/releases/${release.id}/checklist/${itemId}`)
      .set(auth())
      .send({ status: 'passed' });
    const ready = await transition(release.id, 'ready');
    const deployed = await transition(release.id, 'deployed');
    const modifyDeployed = await request(app)
      .patch(`/api/v1/releases/${release.id}`)
      .set(auth())
      .send({ description: 'Too late' });
    const evaluateDeployed = await request(app)
      .post(`/api/v1/releases/${release.id}/evaluate`)
      .set(auth())
      .send({});

    expect(beforeReady.status).toBe(200);
    expect(prematureDeployment.status).toBe(409);
    expect(ready.body.data.release.status).toBe('ready');
    expect(deployed.body.data.release.status).toBe('deployed');
    expect(modifyDeployed.status).toBe(409);
    expect(evaluateDeployed.status).toBe(409);
  });

  it('treats cancelled releases as terminal', async () => {
    const release = await createReleaseRecord();
    const cancelled = await transition(release.id, 'cancelled');

    const modified = await request(app)
      .patch(`/api/v1/releases/${release.id}`)
      .set(auth())
      .send({ description: 'Cannot modify cancellation' });

    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.release.status).toBe('cancelled');
    expect(modified.status).toBe(409);
  });

  it('archives a service referenced by a release without removing the reference', async () => {
    const service = await Service.create({
      name: 'Release Protected Service',
      slug: 'release-protected-service',
      createdBy: creator._id,
    });
    await createReleaseRecord({ service: service._id.toString() });

    const response = await request(app)
      .delete(`/api/v1/services/${service._id}`)
      .set(auth(adminToken));

    expect(response.status).toBe(200);
    expect(response.body.data.service.isArchived).toBe(true);
    await expect(Service.exists({ _id: service._id })).resolves.toBeTruthy();
    await expect(Release.exists({ service: service._id })).resolves.toBeTruthy();
  });
});
