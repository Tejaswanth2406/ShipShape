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
import Incident from '../src/modules/incidents/incident.model.js';
import Release from '../src/modules/releases/release.model.js';
import Service from '../src/modules/services/service.model.js';
import User from '../src/modules/users/user.model.js';

let mongoServer;
let reporter;
let assignee;
let otherMember;
let admin;
let primaryService;
let secondaryService;
let primaryRelease;
let secondaryRelease;
let reporterToken;
let assigneeToken;
let otherMemberToken;
let adminToken;
const app = createApp();
const defaultIncident = {
  title: 'Payment processing outage',
  description: 'Customers cannot complete card payments.',
  severity: 'high',
};

function auth(token = reporterToken) {
  return { Authorization: `Bearer ${token}` };
}

async function reportIncident(overrides = {}, token = reporterToken) {
  return request(app)
    .post('/api/v1/incidents')
    .set(auth(token))
    .send({
      service: primaryService._id.toString(),
      ...defaultIncident,
      ...overrides,
    });
}

async function createIncident(overrides = {}, token = reporterToken) {
  const response = await reportIncident(overrides, token);
  expect(response.status).toBe(201);
  return response.body.data.incident;
}

async function transition(incidentId, status, token = reporterToken, note) {
  return request(app)
    .post(`/api/v1/incidents/${incidentId}/transition`)
    .set(auth(token))
    .send({ status, ...(note ? { note } : {}) });
}

async function resolveIncident(incidentId, resolution, token = reporterToken) {
  return request(app)
    .post(`/api/v1/incidents/${incidentId}/resolve`)
    .set(auth(token))
    .send(resolution === undefined ? {} : { resolution });
}

async function closeIncident(incidentId, token = reporterToken, note) {
  const requestBuilder = request(app)
    .post(`/api/v1/incidents/${incidentId}/close`)
    .set(auth(token));
  return requestBuilder.send(note ? { note } : {});
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await Promise.all([User.init(), Service.init(), Release.init(), Incident.init()]);

  reporter = await User.create({
    name: 'Incident Reporter',
    email: 'incident-reporter@example.com',
    password: 'incident-reporter-password',
    role: 'member',
  });
  assignee = await User.create({
    name: 'Incident Assignee',
    email: 'incident-assignee@example.com',
    password: 'incident-assignee-password',
    role: 'member',
  });
  otherMember = await User.create({
    name: 'Other Incident Member',
    email: 'incident-other@example.com',
    password: 'incident-other-password',
    role: 'member',
  });
  admin = await User.create({
    name: 'Incident Admin',
    email: 'incident-admin@example.com',
    password: 'incident-admin-password',
    role: 'admin',
  });
  primaryService = await Service.create({
    name: 'Incident Primary Service',
    slug: 'incident-primary-service',
    createdBy: reporter._id,
  });
  secondaryService = await Service.create({
    name: 'Incident Secondary Service',
    slug: 'incident-secondary-service',
    createdBy: reporter._id,
  });
  primaryRelease = await Release.create({
    service: primaryService._id,
    version: '1.0.0',
    createdBy: reporter._id,
  });
  secondaryRelease = await Release.create({
    service: secondaryService._id,
    version: '1.0.0',
    createdBy: reporter._id,
  });
  reporterToken = createAccessToken(reporter._id.toString());
  assigneeToken = createAccessToken(assignee._id.toString());
  otherMemberToken = createAccessToken(otherMember._id.toString());
  adminToken = createAccessToken(admin._id.toString());
});

afterEach(async () => {
  await Incident.deleteMany({});
});

afterAll(async () => {
  await Incident.deleteMany({});
  await Release.deleteMany({});
  await Service.deleteMany({});
  await User.deleteMany({});
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('incidents API', () => {
  it('rejects incident creation for services with archived status', async () => {
    const archivedService = await Service.create({
      name: 'Incident Archived Service',
      slug: 'incident-archived-service',
      status: 'archived',
      createdBy: reporter._id,
    });

    const response = await reportIncident({
      service: archivedService._id.toString(),
    });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe('Cannot create an incident for an archived service');
  });

  it('creates an incident with a generated number and initial history', async () => {
    const response = await reportIncident({
      release: primaryRelease._id.toString(),
      assignedTo: assignee._id.toString(),
      reportedBy: admin._id.toString(),
      incidentNumber: 'CLIENT-INCIDENT',
      status: 'closed',
      statusHistory: [],
    });

    expect(response.status).toBe(400);

    const incident = await createIncident({
      release: primaryRelease._id.toString(),
      assignedTo: assignee._id.toString(),
    });
    expect(incident).toMatchObject({
      title: defaultIncident.title,
      service: primaryService._id.toString(),
      release: primaryRelease._id.toString(),
      severity: 'high',
      status: 'open',
      reportedBy: reporter._id.toString(),
      assignedTo: assignee._id.toString(),
    });
    expect(incident.incidentNumber).toMatch(/^INC-\d{8}-[A-F0-9]{12}$/);
    expect(incident.statusHistory).toHaveLength(1);
    expect(incident.statusHistory[0]).toMatchObject({
      fromStatus: null,
      toStatus: 'open',
      changedBy: reporter._id.toString(),
      note: 'Incident reported',
    });
    expect(incident).not.toHaveProperty('_id');
    expect(incident).not.toHaveProperty('__v');
  });

  it('generates unique incident numbers', async () => {
    const first = await createIncident();
    const second = await createIncident({ title: 'A second incident' });

    expect(first.incidentNumber).not.toBe(second.incidentNumber);
  });

  it('rejects unauthenticated incident access', async () => {
    const response = await request(app).get('/api/v1/incidents');

    expect(response.status).toBe(401);
  });

  it('rejects malformed or nonexistent service references', async () => {
    const malformed = await reportIncident({ service: 'not-an-object-id' });
    const missing = await reportIncident({
      service: new mongoose.Types.ObjectId().toString(),
    });

    expect(malformed.status).toBe(400);
    expect(missing.status).toBe(404);
    expect(missing.body.message).toBe('Service not found');
  });

  it('rejects invalid release references and releases from another service', async () => {
    const malformed = await reportIncident({ release: 'bad-id' });
    const missing = await reportIncident({
      release: new mongoose.Types.ObjectId().toString(),
    });
    const wrongService = await reportIncident({
      release: secondaryRelease._id.toString(),
    });

    expect(malformed.status).toBe(400);
    expect(missing.status).toBe(404);
    expect(wrongService.status).toBe(400);
    expect(wrongService.body.message).toBe('Release does not belong to the selected service');
  });

  it('rejects invalid severity and missing required fields', async () => {
    const invalidSeverity = await reportIncident({ severity: 'emergency' });
    const missing = await request(app)
      .post('/api/v1/incidents')
      .set(auth())
      .send({ service: primaryService._id.toString(), severity: 'high' });

    expect(invalidSeverity.status).toBe(400);
    expect(missing.status).toBe(400);
  });

  it('rejects nonexistent or ineligible assignees', async () => {
    const missingAssignee = await reportIncident({
      assignedTo: new mongoose.Types.ObjectId().toString(),
    });

    expect(missingAssignee.status).toBe(404);
    expect(missingAssignee.body.message).toBe('Assignee not found');
  });

  it('lists incidents with pagination and all supported filters', async () => {
    const first = await createIncident({
      release: primaryRelease._id.toString(),
      assignedTo: assignee._id.toString(),
      severity: 'critical',
    });
    const second = await createIncident({
      service: secondaryService._id.toString(),
      release: secondaryRelease._id.toString(),
      title: 'Database replication lag',
      description: 'Replica delay is increasing.',
      severity: 'low',
    });
    await transition(second.id, 'investigating');

    const paginated = await request(app)
      .get('/api/v1/incidents?page=1&limit=1')
      .set(auth());
    const bySeverity = await request(app)
      .get('/api/v1/incidents?severity=critical')
      .set(auth());
    const byStatus = await request(app)
      .get('/api/v1/incidents?status=investigating')
      .set(auth());
    const byService = await request(app)
      .get(`/api/v1/incidents?service=${secondaryService._id}`)
      .set(auth());
    const byRelease = await request(app)
      .get(`/api/v1/incidents?release=${secondaryRelease._id}`)
      .set(auth());
    const byAssignee = await request(app)
      .get(`/api/v1/incidents?assignedTo=${assignee._id}`)
      .set(auth());
    const bySearch = await request(app)
      .get('/api/v1/incidents?search=replication')
      .set(auth());

    expect(paginated.body.data.incidents).toHaveLength(1);
    expect(paginated.body.data.pagination).toMatchObject({
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2,
      hasNextPage: true,
    });
    expect(bySeverity.body.data.incidents[0].id).toBe(first.id);
    expect(byStatus.body.data.incidents[0].id).toBe(second.id);
    expect(byService.body.data.incidents[0].id).toBe(second.id);
    expect(byRelease.body.data.incidents[0].id).toBe(second.id);
    expect(byAssignee.body.data.incidents[0].id).toBe(first.id);
    expect(bySearch.body.data.incidents[0].id).toBe(second.id);
  });

  it('rejects invalid incident list filters', async () => {
    const response = await request(app)
      .get('/api/v1/incidents?status=unknown')
      .set(auth());

    expect(response.status).toBe(400);
  });

  it('retrieves incident details with history and notes', async () => {
    const created = await createIncident();
    await request(app)
      .post(`/api/v1/incidents/${created.id}/notes`)
      .set(auth())
      .send({ content: 'Investigating payment gateway logs.' });

    const response = await request(app)
      .get(`/api/v1/incidents/${created.id}`)
      .set(auth(otherMemberToken));

    expect(response.status).toBe(200);
    expect(response.body.data.incident.statusHistory).toHaveLength(1);
    expect(response.body.data.incident.investigationNotes).toHaveLength(1);
  });

  it('rejects invalid identifiers and returns 404 for missing incidents', async () => {
    const malformed = await request(app)
      .get('/api/v1/incidents/not-an-id')
      .set(auth());
    const missing = await request(app)
      .get(`/api/v1/incidents/${new mongoose.Types.ObjectId()}`)
      .set(auth());

    expect(malformed.status).toBe(400);
    expect(missing.status).toBe(404);
  });

  it('lets the creator update descriptive fields and denies unrelated members', async () => {
    const incident = await createIncident();
    const updated = await request(app)
      .patch(`/api/v1/incidents/${incident.id}`)
      .set(auth())
      .send({ title: 'Payment outage investigation', severity: 'critical' });
    const forbidden = await request(app)
      .patch(`/api/v1/incidents/${incident.id}`)
      .set(auth(otherMemberToken))
      .send({ title: 'Unauthorized edit' });

    expect(updated.status).toBe(200);
    expect(updated.body.data.incident).toMatchObject({
      title: 'Payment outage investigation',
      severity: 'critical',
    });
    expect(forbidden.status).toBe(403);
  });

  it('allows assigned users to update incidents and rejects protected fields', async () => {
    const incident = await createIncident({ assignedTo: assignee._id.toString() });
    const updated = await request(app)
      .patch(`/api/v1/incidents/${incident.id}`)
      .set(auth(assigneeToken))
      .send({ description: 'Assignee investigation update' });
    const investigating = await transition(incident.id, 'investigating', assigneeToken);
    const protectedUpdate = await request(app)
      .patch(`/api/v1/incidents/${incident.id}`)
      .set(auth())
      .send({ reportedBy: admin._id.toString(), status: 'closed' });

    expect(updated.status).toBe(200);
    expect(investigating.status).toBe(200);
    expect(protectedUpdate.status).toBe(400);
  });

  it('allows admins to update incidents', async () => {
    const incident = await createIncident();
    const response = await request(app)
      .patch(`/api/v1/incidents/${incident.id}`)
      .set(auth(adminToken))
      .send({ description: 'Admin investigation detail' });

    expect(response.status).toBe(200);
  });

  it('allows only the reporter or an admin to assign or reassign', async () => {
    const incident = await createIncident();
    const forbidden = await request(app)
      .patch(`/api/v1/incidents/${incident.id}/assign`)
      .set(auth(assigneeToken))
      .send({ assignedTo: otherMember._id.toString() });
    const assigned = await request(app)
      .patch(`/api/v1/incidents/${incident.id}/assign`)
      .set(auth())
      .send({ assignedTo: assignee._id.toString() });
    const nonexistent = await request(app)
      .patch(`/api/v1/incidents/${incident.id}/assign`)
      .set(auth())
      .send({ assignedTo: new mongoose.Types.ObjectId().toString() });
    const unassigned = await request(app)
      .patch(`/api/v1/incidents/${incident.id}/assign`)
      .set(auth(adminToken))
      .send({ assignedTo: null });

    expect(forbidden.status).toBe(403);
    expect(assigned.status).toBe(200);
    expect(assigned.body.data.incident.assignedTo).toBe(assignee._id.toString());
    expect(nonexistent.status).toBe(404);
    expect(unassigned.status).toBe(200);
    expect(unassigned.body.data.incident.assignedTo).toBeNull();
  });

  it('appends notes with server-generated authorship and timestamps', async () => {
    const incident = await createIncident({ assignedTo: assignee._id.toString() });
    const first = await request(app)
      .post(`/api/v1/incidents/${incident.id}/notes`)
      .set(auth())
      .send({ content: 'Checked the payment provider status.' });
    const second = await request(app)
      .post(`/api/v1/incidents/${incident.id}/notes`)
      .set(auth(assigneeToken))
      .send({ content: 'Provider reports elevated latency.' });

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.body.data.incident.investigationNotes).toHaveLength(2);
    expect(second.body.data.incident.investigationNotes[0]).toMatchObject({
      content: 'Checked the payment provider status.',
      author: reporter._id.toString(),
    });
    expect(second.body.data.incident.investigationNotes[0].createdAt).toBeTruthy();
    expect(second.body.data.incident.investigationNotes[1].author).toBe(assignee._id.toString());
  });

  it('rejects empty notes, forged authorship, and unauthorized note creation', async () => {
    const incident = await createIncident();
    const empty = await request(app)
      .post(`/api/v1/incidents/${incident.id}/notes`)
      .set(auth())
      .send({ content: '   ' });
    const forged = await request(app)
      .post(`/api/v1/incidents/${incident.id}/notes`)
      .set(auth())
      .send({ content: 'A note', author: admin._id.toString() });
    const forbidden = await request(app)
      .post(`/api/v1/incidents/${incident.id}/notes`)
      .set(auth(otherMemberToken))
      .send({ content: 'Unauthorized note' });

    expect(empty.status).toBe(400);
    expect(forged.status).toBe(400);
    expect(forbidden.status).toBe(403);
  });

  it('records each valid status transition in order', async () => {
    const incident = await createIncident();
    const investigating = await transition(incident.id, 'investigating', reporterToken, 'Started triage');
    const monitoring = await transition(incident.id, 'monitoring');
    const resumed = await transition(incident.id, 'investigating');
    const resolved = await resolveIncident(incident.id, 'Provider configuration was corrected.');

    expect(investigating.status).toBe(200);
    expect(monitoring.status).toBe(200);
    expect(resumed.status).toBe(200);
    expect(resolved.status).toBe(200);
    expect(resolved.body.data.incident.statusHistory).toHaveLength(5);
    expect(resolved.body.data.incident.statusHistory.map((entry) => entry.toStatus)).toEqual([
      'open',
      'investigating',
      'monitoring',
      'investigating',
      'resolved',
    ]);
    expect(resolved.body.data.incident.statusHistory[1]).toMatchObject({
      fromStatus: 'open',
      toStatus: 'investigating',
      changedBy: reporter._id.toString(),
      note: 'Started triage',
    });
  });

  it('rejects invalid transitions, direct status updates, and empty resolutions', async () => {
    const incident = await createIncident();
    const invalid = await transition(incident.id, 'monitoring');
    const direct = await request(app)
      .patch(`/api/v1/incidents/${incident.id}`)
      .set(auth())
      .send({ status: 'resolved' });
    const genericResolve = await transition(incident.id, 'resolved');
    const noResolution = await resolveIncident(incident.id);

    expect(invalid.status).toBe(409);
    expect(direct.status).toBe(400);
    expect(genericResolve.status).toBe(400);
    expect(noResolution.status).toBe(400);
  });

  it('requires and records resolution when resolving through the transition endpoint', async () => {
    const incident = await createIncident();
    await transition(incident.id, 'investigating');

    const response = await request(app)
      .post(`/api/v1/incidents/${incident.id}/transition`)
      .set(auth())
      .send({
        status: 'resolved',
        resolution: 'Restored payment gateway configuration.',
      });

    expect(response.status).toBe(200);
    expect(response.body.data.incident).toMatchObject({
      status: 'resolved',
      resolution: 'Restored payment gateway configuration.',
    });
    expect(response.body.data.incident.statusHistory.at(-1)).toMatchObject({
      fromStatus: 'investigating',
      toStatus: 'resolved',
      changedBy: reporter._id.toString(),
    });
  });

  it('preserves previous resolution details when a resolved incident is reopened', async () => {
    const incident = await createIncident();
    await transition(incident.id, 'investigating');
    const firstResolution = await resolveIncident(incident.id, 'Restarted the payment worker.');
    const previousResolvedAt = firstResolution.body.data.incident.resolvedAt;

    const reopened = await transition(incident.id, 'investigating', reporterToken, 'Issue recurred');

    expect(reopened.status).toBe(200);
    expect(reopened.body.data.incident.status).toBe('investigating');
    expect(reopened.body.data.incident.resolution).toBeUndefined();
    expect(reopened.body.data.incident.resolvedAt).toBeUndefined();
    expect(reopened.body.data.incident.resolutionHistory).toHaveLength(1);
    expect(reopened.body.data.incident.resolutionHistory[0]).toMatchObject({
      resolution: 'Restarted the payment worker.',
      resolvedAt: previousResolvedAt,
      reopenedBy: reporter._id.toString(),
    });
    expect(reopened.body.data.incident.statusHistory).toHaveLength(4);
    expect(reopened.body.data.incident.statusHistory[3]).toMatchObject({
      fromStatus: 'resolved',
      toStatus: 'investigating',
      note: 'Issue recurred',
    });
  });

  it('closes resolved incidents and rejects closing unresolved incidents', async () => {
    const openIncident = await createIncident();
    const unresolvedClose = await closeIncident(openIncident.id);
    await transition(openIncident.id, 'investigating');
    await resolveIncident(openIncident.id, 'Fixed the payment configuration.');
    const closed = await closeIncident(openIncident.id, reporterToken, 'Verified with support');

    expect(unresolvedClose.status).toBe(409);
    expect(closed.status).toBe(200);
    expect(closed.body.data.incident.status).toBe('closed');
    expect(closed.body.data.incident.closedAt).toBeTruthy();
    expect(closed.body.data.incident.statusHistory.at(-1)).toMatchObject({
      fromStatus: 'resolved',
      toStatus: 'closed',
      note: 'Verified with support',
    });
  });

  it('does not allow modifying a closed incident', async () => {
    const incident = await createIncident();
    await transition(incident.id, 'investigating');
    await resolveIncident(incident.id, 'Resolved the issue.');
    await closeIncident(incident.id);

    const update = await request(app)
      .patch(`/api/v1/incidents/${incident.id}`)
      .set(auth())
      .send({ title: 'Closed edit' });
    const assignment = await request(app)
      .patch(`/api/v1/incidents/${incident.id}/assign`)
      .set(auth())
      .send({ assignedTo: assignee._id.toString() });
    const note = await request(app)
      .post(`/api/v1/incidents/${incident.id}/notes`)
      .set(auth())
      .send({ content: 'Late note' });

    expect(update.status).toBe(409);
    expect(assignment.status).toBe(409);
    expect(note.status).toBe(409);
  });

  it('archives services with incidents and preserves their references', async () => {
    const protectedService = await Service.create({
      name: 'Incident Protected Service',
      slug: 'incident-protected-service',
      createdBy: reporter._id,
    });
    await createIncident({ service: protectedService._id.toString() });

    const archive = await request(app)
      .delete(`/api/v1/services/${protectedService._id}`)
      .set(auth(adminToken));
    expect(archive.status).toBe(200);
    expect(archive.body.data.service.isArchived).toBe(true);
    await expect(Service.exists({ _id: protectedService._id })).resolves.toBeTruthy();
    await expect(Incident.exists({ service: protectedService._id })).resolves.toBeTruthy();
  });
});
