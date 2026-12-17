import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { createAccessToken } from '../src/utils/accessToken.js';
import Activity from '../src/modules/activity/activity.model.js';
import { ActivityActions as Actions, ActivityEntityTypes as Entities } from '../src/modules/activity/activity.constants.js';
import {
  recordActivity,
  recordActivityBestEffort,
} from '../src/modules/activity/activity.service.js';
import Incident from '../src/modules/incidents/incident.model.js';
import Release from '../src/modules/releases/release.model.js';
import Service from '../src/modules/services/service.model.js';
import User from '../src/modules/users/user.model.js';

let mongoServer;
let member;
let otherMember;
let admin;
let memberToken;
let otherMemberToken;
let adminToken;
const app = createApp();

function auth(token = memberToken) {
  return { Authorization: `Bearer ${token}` };
}

async function createService(overrides = {}, token = memberToken) {
  return request(app)
    .post('/api/v1/services')
    .set(auth(token))
    .send({ name: 'Activity Service', ...overrides });
}

async function createRelease(serviceId, overrides = {}, token = memberToken) {
  return request(app)
    .post('/api/v1/releases')
    .set(auth(token))
    .send({ service: serviceId, version: '1.0.0', ...overrides });
}

async function createIncident(serviceId, overrides = {}, token = memberToken) {
  return request(app)
    .post('/api/v1/incidents')
    .set(auth(token))
    .send({
      service: serviceId,
      title: 'Activity test incident',
      description: 'Testing audit activity.',
      severity: 'high',
      ...overrides,
    });
}

async function seedActivity(overrides = {}) {
  return recordActivity({
    actorId: member._id.toString(),
    action: Actions.SERVICE_CREATED,
    entityType: Entities.SERVICE,
    entityId: new mongoose.Types.ObjectId().toString(),
    entityName: 'Seed service',
    description: 'Service created',
    metadata: {},
    ...overrides,
  });
}

async function clearActivities() {
  await Activity.collection.deleteMany({});
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await Promise.all([
    User.init(),
    Service.init(),
    Release.init(),
    Incident.init(),
    Activity.init(),
  ]);

  member = await User.create({
    name: 'Activity Member',
    email: 'activity-member@example.com',
    password: 'activity-member-password',
    role: 'member',
  });
  otherMember = await User.create({
    name: 'Activity Other Member',
    email: 'activity-other@example.com',
    password: 'activity-other-password',
    role: 'member',
  });
  admin = await User.create({
    name: 'Activity Admin',
    email: 'activity-admin@example.com',
    password: 'activity-admin-password',
    role: 'admin',
  });
  memberToken = createAccessToken(member._id.toString());
  otherMemberToken = createAccessToken(otherMember._id.toString());
  adminToken = createAccessToken(admin._id.toString());
});

afterEach(async () => {
  await clearActivities();
  await Incident.deleteMany({});
  await Release.deleteMany({});
  await Service.deleteMany({});
  await User.deleteMany({
    _id: { $nin: [member._id, otherMember._id, admin._id] },
  });
});

afterAll(async () => {
  await clearActivities();
  await Incident.deleteMany({});
  await Release.deleteMany({});
  await Service.deleteMany({});
  await User.deleteMany({});
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('Activity model and recording service', () => {
  it('creates a supported event and generates its timestamp on the server', async () => {
    const activity = await recordActivity({
      actorId: member._id.toString(),
      action: Actions.SERVICE_CREATED,
      entityType: Entities.SERVICE,
      entityId: new mongoose.Types.ObjectId().toString(),
      entityName: 'Payments',
      description: 'Service created',
    });

    expect(activity).toMatchObject({
      actor: member._id.toString(),
      action: Actions.SERVICE_CREATED,
      entityType: Entities.SERVICE,
      entityName: 'Payments',
    });
    expect(activity.createdAt).toBeInstanceOf(Date);
  });

  it('keeps a successful domain change when recording activity fails', async () => {
    const createActivity = vi.spyOn(Activity, 'create')
      .mockRejectedValueOnce(new Error('activity storage unavailable'));

    try {
      const response = await createService();
      expect(response.status).toBe(201);
      expect(await Service.exists({ name: 'Activity Service' })).toBeTruthy();
      expect(await Activity.countDocuments({ action: Actions.SERVICE_CREATED })).toBe(0);
    } finally {
      createActivity.mockRestore();
    }
  });

  it('returns a failed result when best-effort activity storage rejects the event', async () => {
    const createActivity = vi.spyOn(Activity, 'create')
      .mockRejectedValueOnce(new Error('activity storage unavailable'));

    try {
      await expect(recordActivityBestEffort({
        actorId: member._id.toString(),
        action: Actions.SERVICE_CREATED,
        entityType: Entities.SERVICE,
        entityId: new mongoose.Types.ObjectId().toString(),
        entityName: 'Activity Service',
        description: 'Service created',
      })).resolves.toBe(false);
    } finally {
      createActivity.mockRestore();
    }
  });

  it('prevents normal Mongoose updates to existing audit fields', async () => {
    const activity = await seedActivity();
    const originalCreatedAt = activity.createdAt;

    await Activity.updateOne(
      { _id: activity.id },
      {
        $set: {
          description: 'Forged description',
          createdAt: new Date('2000-01-01T00:00:00.000Z'),
        },
      },
    );

    const unchanged = await Activity.findById(activity.id);
    expect(unchanged.description).toBe('Service created');
    expect(unchanged.createdAt).toEqual(originalCreatedAt);
  });

  it('rejects normal Mongoose delete operations', async () => {
    const activity = await seedActivity();
    await expect(Activity.deleteOne({ _id: activity.id }))
      .rejects.toThrow('Activity records are append-only');
    await expect(Activity.findByIdAndDelete(activity.id))
      .rejects.toThrow('Activity records are append-only');
    expect(await Activity.exists({ _id: activity.id })).toBeTruthy();
  });

  it('rejects unsupported actions, mismatched entity types, and missing model fields', async () => {
    await expect(recordActivity({
      actorId: member._id.toString(),
      action: 'user.password_changed',
      entityType: Entities.USER,
      entityId: member._id.toString(),
      entityName: 'User',
      description: 'Unsupported event',
    })).rejects.toMatchObject({ statusCode: 400 });

    await expect(recordActivity({
      actorId: member._id.toString(),
      action: Actions.SERVICE_CREATED,
      entityType: Entities.USER,
      entityId: member._id.toString(),
      entityName: 'User',
      description: 'Wrong event entity',
    })).rejects.toMatchObject({ statusCode: 400 });

    await expect(Activity.create({
      action: Actions.SERVICE_CREATED,
      entityType: Entities.SERVICE,
    })).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('rejects invalid entity types at the model boundary', async () => {
    await expect(Activity.create({
      action: Actions.SERVICE_CREATED,
      entityType: 'database',
      entityId: new mongoose.Types.ObjectId(),
      entityName: 'Invalid',
      description: 'Invalid entity type',
    })).rejects.toMatchObject({ name: 'ValidationError' });
  });

  it('strips sensitive and unrecognized metadata fields', async () => {
    const activity = await recordActivity({
      actorId: member._id.toString(),
      action: Actions.AUTH_REGISTERED,
      entityType: Entities.USER,
      entityId: member._id.toString(),
      entityName: `User ${member._id}`,
      description: 'User registered',
      metadata: {
        role: 'member',
        password: 'do-not-store',
        passwordHash: 'do-not-store',
        accessToken: 'do-not-store',
        authorization: 'Bearer do-not-store',
      },
    });

    expect(activity.metadata).toEqual({ role: 'member' });
    expect(JSON.stringify(activity)).not.toContain('do-not-store');
  });
});

describe('Activity event integration', () => {
  it('records registration and successful login without credentials or failed login events', async () => {
    const registration = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'New Activity User',
        email: 'new-activity@example.com',
        password: 'new-activity-password',
      });
    expect(registration.status).toBe(201);
    expect(await Activity.countDocuments({ action: Actions.AUTH_REGISTERED })).toBe(1);

    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'new-activity@example.com',
        password: 'new-activity-password',
      });
    expect(login.status).toBe(200);
    expect(await Activity.countDocuments({ action: Actions.AUTH_LOGGED_IN })).toBe(1);

    const failedLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'new-activity@example.com',
        password: 'incorrect-password',
      });
    expect(failedLogin.status).toBe(401);

    const activities = await Activity.find({});
    expect(activities).toHaveLength(2);
    expect(JSON.stringify(activities)).not.toContain('new-activity-password');
    expect(activities.every(({ metadata }) => !Object.hasOwn(metadata, 'email'))).toBe(true);
  });

  it('records service creation, updates, and archiving with authenticated actors', async () => {
    const created = await createService();
    expect(created.status).toBe(201);
    const serviceId = created.body.data.service.id;

    const update = await request(app)
      .patch(`/api/v1/services/${serviceId}`)
      .set(auth())
      .send({ description: 'Updated service description' });
    expect(update.status).toBe(200);

    const archive = await request(app)
      .delete(`/api/v1/services/${serviceId}`)
      .set(auth(adminToken));
    expect(archive.status).toBe(200);

    const events = await Activity.find({ entityId: serviceId }).sort({ createdAt: 1 });
    expect(events.map(({ action }) => action)).toEqual([
      Actions.SERVICE_CREATED,
      Actions.SERVICE_UPDATED,
      Actions.SERVICE_ARCHIVED,
    ]);
    expect(events.every(({ actor }) => actor.toString() === member._id.toString()
      || actor.toString() === admin._id.toString())).toBe(true);
  });

  it('records release creation, checklist changes, readiness evaluation, and deployment', async () => {
    const service = await createService();
    const serviceId = service.body.data.service.id;
    const releaseResponse = await createRelease(serviceId);
    expect(releaseResponse.status).toBe(201);
    const releaseId = releaseResponse.body.data.release.id;

    expect((await request(app)
      .patch(`/api/v1/releases/${releaseId}`)
      .set(auth())
      .send({ description: 'Updated release description' })).status).toBe(200);

    const checklist = await request(app)
      .post(`/api/v1/releases/${releaseId}/checklist`)
      .set(auth())
      .send({ title: 'Run tests' });
    expect(checklist.status).toBe(201);
    const itemId = checklist.body.data.release.checklist[0].id;

    const checked = await request(app)
      .patch(`/api/v1/releases/${releaseId}/checklist/${itemId}`)
      .set(auth())
      .send({ status: 'passed' });
    expect(checked.status).toBe(200);

    const evaluated = await request(app)
      .post(`/api/v1/releases/${releaseId}/evaluate`)
      .set(auth())
      .send({});
    expect(evaluated.status).toBe(200);

    expect((await request(app)
      .post(`/api/v1/releases/${releaseId}/transition`)
      .set(auth())
      .send({ status: 'in_progress' })).status).toBe(200);
    expect((await request(app)
      .post(`/api/v1/releases/${releaseId}/transition`)
      .set(auth())
      .send({ status: 'ready' })).status).toBe(200);
    expect((await request(app)
      .post(`/api/v1/releases/${releaseId}/transition`)
      .set(auth())
      .send({ status: 'deployed' })).status).toBe(200);

    const actions = (await Activity.find({ entityId: releaseId })).map(({ action }) => action);
    expect(actions).toContain(Actions.RELEASE_CREATED);
    expect(actions).toContain(Actions.RELEASE_UPDATED);
    expect(actions.filter((action) => action === Actions.RELEASE_CHECKLIST_UPDATED)).toHaveLength(2);
    expect(actions).toContain(Actions.RELEASE_EVALUATED);
    expect(actions).toContain(Actions.RELEASE_STATUS_CHANGED);
    expect(actions.filter((action) => action === Actions.RELEASE_DEPLOYED)).toHaveLength(1);
  });

  it('records incident creation, assignment, investigation, resolution, and closure', async () => {
    const service = await createService();
    const serviceId = service.body.data.service.id;
    const incidentResponse = await createIncident(serviceId);
    expect(incidentResponse.status).toBe(201);
    const incidentId = incidentResponse.body.data.incident.id;

    expect((await request(app)
      .patch(`/api/v1/incidents/${incidentId}/assign`)
      .set(auth())
      .send({ assignedTo: otherMember._id.toString() })).status).toBe(200);
    expect((await request(app)
      .patch(`/api/v1/incidents/${incidentId}`)
      .set(auth())
      .send({ title: 'Updated activity incident' })).status).toBe(200);
    expect((await request(app)
      .post(`/api/v1/incidents/${incidentId}/notes`)
      .set(auth())
      .send({ content: 'Provider confirms a temporary outage.' })).status).toBe(201);
    expect((await request(app)
      .post(`/api/v1/incidents/${incidentId}/transition`)
      .set(auth())
      .send({ status: 'investigating' })).status).toBe(200);
    expect((await request(app)
      .post(`/api/v1/incidents/${incidentId}/resolve`)
      .set(auth())
      .send({ resolution: 'Service restored after configuration rollback.' })).status).toBe(200);
    expect((await request(app)
      .post(`/api/v1/incidents/${incidentId}/close`)
      .set(auth())
      .send({})).status).toBe(200);

    const actions = (await Activity.find({ entityId: incidentId })).map(({ action }) => action);
    expect(actions).toContain(Actions.INCIDENT_CREATED);
    expect(actions).toContain(Actions.INCIDENT_ASSIGNED);
    expect(actions).toContain(Actions.INCIDENT_UPDATED);
    expect(actions).toContain(Actions.INCIDENT_STATUS_CHANGED);
    expect(actions).toContain(Actions.INCIDENT_NOTE_ADDED);
    expect(actions).toContain(Actions.INCIDENT_RESOLVED);
    expect(actions).toContain(Actions.INCIDENT_CLOSED);
    expect(actions.filter((action) => action === Actions.INCIDENT_RESOLVED)).toHaveLength(1);

    const events = await Activity.find({ entityId: incidentId });
    expect(JSON.stringify(events)).not.toContain('Service restored after configuration rollback.');
  });

  it('does not record failed business operations or allow clients to forge event identity', async () => {
    const badService = await createService({ name: ' ' });
    expect(badService.status).toBe(400);

    const forgedActor = await createService({ owner: 'Platform', actor: admin._id.toString() });
    expect(forgedActor.status).toBe(400);
    expect(await Activity.countDocuments({ action: Actions.SERVICE_CREATED })).toBe(0);

    const publicWrite = await request(app)
      .post('/api/v1/activity')
      .set(auth())
      .send({
        actor: admin._id.toString(),
        action: Actions.SERVICE_CREATED,
        createdAt: new Date().toISOString(),
      });
    expect(publicWrite.status).toBe(404);
    expect(await Activity.countDocuments({})).toBe(0);
  });
});

describe('Activity read-only API', () => {
  it('requires authentication and exposes no write routes', async () => {
    expect((await request(app).get('/api/v1/activity')).status).toBe(401);
    expect((await request(app).get(`/api/v1/activity/${new mongoose.Types.ObjectId()}`)).status).toBe(401);
    expect((await request(app).post('/api/v1/activity').set(auth()).send({})).status).toBe(404);
    expect((await request(app).patch(`/api/v1/activity/${new mongoose.Types.ObjectId()}`).set(auth()).send({})).status).toBe(404);
    expect((await request(app).delete(`/api/v1/activity/${new mongoose.Types.ObjectId()}`).set(auth())).status).toBe(404);
  });

  it('paginates newest-first and filters by action, entity, actor, and date range', async () => {
    const first = await seedActivity();
    const secondEntityId = new mongoose.Types.ObjectId().toString();
    const second = await seedActivity({
      entityId: secondEntityId,
      entityName: 'Second service',
    });
    const third = await seedActivity({
      action: Actions.AUTH_LOGGED_IN,
      entityType: Entities.USER,
      entityId: member._id.toString(),
      entityName: `User ${member._id}`,
      description: 'User logged in',
      actorId: member._id.toString(),
    });
    await Activity.create({
      actor: member._id,
      action: Actions.SERVICE_CREATED,
      entityType: Entities.SERVICE,
      entityId: new mongoose.Types.ObjectId(),
      entityName: 'Old service',
      description: 'Old service activity',
      metadata: {},
      createdAt: new Date('1999-01-01T00:00:00.000Z'),
    });

    const pagination = await request(app)
      .get('/api/v1/activity?page=1&limit=1')
      .set(auth());
    expect(pagination.status).toBe(200);
    expect(pagination.body.data.activities).toHaveLength(1);
    expect(pagination.body.data.activities[0].id).toBe(third.id);
    expect(pagination.body.data.pagination).toMatchObject({
      page: 1,
      limit: 1,
      total: 4,
      totalPages: 4,
      hasNextPage: true,
      hasPreviousPage: false,
    });

    const actionFilter = await request(app)
      .get(`/api/v1/activity?action=${Actions.SERVICE_CREATED}&entityType=service&entityId=${secondEntityId}&actor=${member._id}`)
      .set(auth());
    expect(actionFilter.status).toBe(200);
    expect(actionFilter.body.data.activities.map(({ id }) => id)).toEqual([second.id]);

    const now = new Date(Date.now() + 1000).toISOString();
    const dateFilter = await request(app)
      .get(`/api/v1/activity?startDate=2000-01-01T00:00:00.000Z&endDate=${encodeURIComponent(now)}`)
      .set(auth());
    expect(dateFilter.status).toBe(200);
    expect(dateFilter.body.data.activities).toHaveLength(3);
    expect(first.id).not.toBe(second.id);
  });

  it('validates filters and returns activity details or 404', async () => {
    const activity = await seedActivity();
    const invalid = await request(app)
      .get('/api/v1/activity?action=not-a-supported-action')
      .set(auth());
    expect(invalid.status).toBe(400);

    const reversedRange = await request(app)
      .get('/api/v1/activity?startDate=2026-01-02T00:00:00.000Z&endDate=2026-01-01T00:00:00.000Z')
      .set(auth());
    expect(reversedRange.status).toBe(400);

    const details = await request(app)
      .get(`/api/v1/activity/${activity.id}`)
      .set(auth());
    expect(details.status).toBe(200);
    expect(details.body.data.activity).toMatchObject({
      id: activity.id,
      action: Actions.SERVICE_CREATED,
      actor: member._id.toString(),
    });

    const missing = await request(app)
      .get(`/api/v1/activity/${new mongoose.Types.ObjectId()}`)
      .set(auth());
    expect(missing.status).toBe(404);
  });
});
