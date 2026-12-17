import { randomBytes } from 'node:crypto';
import Incident from './incident.model.js';
import Service from '../services/service.model.js';
import Release from '../releases/release.model.js';
import User from '../users/user.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { ActivityActions, ActivityEntityTypes } from '../activity/activity.constants.js';
import { recordActivityBestEffort } from '../activity/activity.service.js';

const transitions = {
  open: ['investigating'],
  investigating: ['monitoring', 'resolved'],
  monitoring: ['investigating', 'resolved'],
  resolved: ['closed', 'investigating'],
  closed: [],
};

function toStatusHistoryResponse(entry) {
  return {
    id: entry._id.toString(),
    fromStatus: entry.fromStatus,
    toStatus: entry.toStatus,
    changedBy: entry.changedBy.toString(),
    changedAt: entry.changedAt,
    note: entry.note,
  };
}

function toInvestigationNoteResponse(note) {
  return {
    id: note._id.toString(),
    content: note.content,
    author: note.author.toString(),
    createdAt: note.createdAt,
  };
}

function toResolutionHistoryResponse(entry) {
  return {
    id: entry._id.toString(),
    resolution: entry.resolution,
    resolvedAt: entry.resolvedAt,
    reopenedAt: entry.reopenedAt,
    reopenedBy: entry.reopenedBy.toString(),
  };
}

function toIncidentResponse(incident) {
  return {
    id: incident._id.toString(),
    incidentNumber: incident.incidentNumber,
    title: incident.title,
    description: incident.description,
    service: incident.service.toString(),
    release: incident.release?.toString() ?? null,
    severity: incident.severity,
    status: incident.status,
    reportedBy: incident.reportedBy.toString(),
    assignedTo: incident.assignedTo?.toString() ?? null,
    resolution: incident.resolution,
    resolvedAt: incident.resolvedAt,
    closedAt: incident.closedAt,
    statusHistory: incident.statusHistory.map(toStatusHistoryResponse),
    investigationNotes: incident.investigationNotes.map(toInvestigationNoteResponse),
    resolutionHistory: incident.resolutionHistory.map(toResolutionHistoryResponse),
    createdAt: incident.createdAt,
    updatedAt: incident.updatedAt,
  };
}

function createIncidentNumber() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const suffix = randomBytes(6).toString('hex').toUpperCase();
  return `INC-${date}-${suffix}`;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function assertCanModify(incident, user) {
  const userId = user.id;
  const isCreator = incident.reportedBy.toString() === userId;
  const isAssignee = incident.assignedTo?.toString() === userId;

  if (user.role !== 'admin' && !isCreator && !isAssignee) {
    throw new ApiError(403, 'Only the reporter, assignee, or an admin can modify this incident');
  }

  if (incident.status === 'closed') {
    throw new ApiError(409, 'Closed incidents cannot be modified');
  }
}

function assertCanReassign(incident, user) {
  if (user.role !== 'admin' && incident.reportedBy.toString() !== user.id) {
    throw new ApiError(403, 'Only the reporter or an admin can reassign this incident');
  }

  if (incident.status === 'closed') {
    throw new ApiError(409, 'Closed incidents cannot be modified');
  }
}

async function getMutableIncident(id, user) {
  const incident = await Incident.findById(id);
  if (!incident) {
    throw new ApiError(404, 'Incident not found');
  }

  assertCanModify(incident, user);
  return incident;
}

async function saveIncident(incident) {
  try {
    await incident.save();
    return toIncidentResponse(incident);
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(409, 'Incident number collision; please retry');
    }

    throw error;
  }
}

async function saveIncidentWithActivity(incident, {
  actorId,
  action,
  description,
  metadata = {},
}) {
  const response = await saveIncident(incident);
  await recordActivityBestEffort({
    actorId,
    action,
    entityType: ActivityEntityTypes.INCIDENT,
    entityId: incident._id,
    entityName: incident.incidentNumber,
    description,
    metadata,
  });
  return response;
}

async function validateAssignee(assignedTo) {
  if (!assignedTo) return null;

  const assignee = await User.findById(assignedTo);
  if (!assignee) {
    throw new ApiError(404, 'Assignee not found');
  }
  if (!['admin', 'member'].includes(assignee.role)) {
    throw new ApiError(400, 'User is not eligible for incident assignment');
  }

  return assignee._id;
}

export async function createIncident({ title, description, service, release, severity, assignedTo, reportedBy }) {
  const existingService = await Service.findById(service);
  if (!existingService) {
    throw new ApiError(404, 'Service not found');
  }
  if (existingService.isArchived || existingService.status === 'archived') {
    throw new ApiError(409, 'Cannot create an incident for an archived service');
  }

  if (release) {
    const releaseRecord = await Release.findById(release);
    if (!releaseRecord) {
      throw new ApiError(404, 'Release not found');
    }
    if (releaseRecord.service.toString() !== service) {
      throw new ApiError(400, 'Release does not belong to the selected service');
    }
  }

  const assigneeId = await validateAssignee(assignedTo);
  const createdAt = new Date();
  const incident = new Incident({
    incidentNumber: createIncidentNumber(),
    title,
    description,
    service,
    release,
    severity,
    status: 'open',
    reportedBy,
    assignedTo: assigneeId,
    statusHistory: [{
      fromStatus: null,
      toStatus: 'open',
      changedBy: reportedBy,
      changedAt: createdAt,
      note: 'Incident reported',
    }],
  });

  return saveIncidentWithActivity(incident, {
    actorId: reportedBy,
    action: ActivityActions.INCIDENT_CREATED,
    description: 'Incident reported',
    metadata: {
      incidentNumber: incident.incidentNumber,
      serviceId: service,
      severity,
    },
  });
}

export async function listIncidents({ page, limit, service, release, severity, status, assignedTo, search }) {
  const filter = {};
  if (service) filter.service = service;
  if (release) filter.release = release;
  if (severity) filter.severity = severity;
  if (status) filter.status = status;
  if (assignedTo) filter.assignedTo = assignedTo;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { incidentNumber: pattern },
      { title: pattern },
      { description: pattern },
    ];
  }

  const skip = (page - 1) * limit;
  const [incidents, total] = await Promise.all([
    Incident.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit),
    Incident.countDocuments(filter),
  ]);
  const totalPages = Math.ceil(total / limit);

  return {
    incidents: incidents.map(toIncidentResponse),
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
}

export async function findIncidentById(id) {
  const incident = await Incident.findById(id);
  if (!incident) {
    throw new ApiError(404, 'Incident not found');
  }

  return toIncidentResponse(incident);
}

export async function updateIncident(id, changes, user) {
  const incident = await getMutableIncident(id, user);
  if (Object.hasOwn(changes, 'title')) incident.title = changes.title;
  if (Object.hasOwn(changes, 'description')) incident.description = changes.description;
  if (Object.hasOwn(changes, 'severity')) incident.severity = changes.severity;
  return saveIncidentWithActivity(incident, {
    actorId: user.id,
    action: ActivityActions.INCIDENT_UPDATED,
    description: 'Incident updated',
    metadata: { changedFields: Object.keys(changes) },
  });
}

export async function assignIncident(id, assignedTo, user) {
  const incident = await Incident.findById(id);
  if (!incident) {
    throw new ApiError(404, 'Incident not found');
  }
  assertCanReassign(incident, user);

  incident.assignedTo = await validateAssignee(assignedTo);
  return saveIncidentWithActivity(incident, {
    actorId: user.id,
    action: ActivityActions.INCIDENT_ASSIGNED,
    description: 'Incident assignment updated',
    metadata: { assignedTo: incident.assignedTo?.toString() ?? null },
  });
}

export async function transitionIncident(id, targetStatus, user, { note, resolution } = {}) {
  const incident = await getMutableIncident(id, user);
  const allowedTargets = transitions[incident.status];
  if (!allowedTargets.includes(targetStatus)) {
    throw new ApiError(
      409,
      `Invalid incident status transition from ${incident.status} to ${targetStatus}`,
    );
  }
  if (targetStatus === 'resolved' && !resolution?.trim()) {
    throw new ApiError(400, 'A non-empty resolution is required');
  }

  const previousStatus = incident.status;
  const changedAt = new Date();
  if (previousStatus === 'resolved' && targetStatus === 'investigating') {
    if (incident.resolution && incident.resolvedAt) {
      incident.resolutionHistory.push({
        resolution: incident.resolution,
        resolvedAt: incident.resolvedAt,
        reopenedAt: changedAt,
        reopenedBy: user.id,
      });
    }
    incident.resolution = undefined;
    incident.resolvedAt = undefined;
  }

  if (targetStatus === 'resolved') {
    incident.resolution = resolution.trim();
    incident.resolvedAt = changedAt;
  }
  if (targetStatus === 'closed') {
    incident.closedAt = changedAt;
  }

  incident.statusHistory.push({
    fromStatus: previousStatus,
    toStatus: targetStatus,
    changedBy: user.id,
    changedAt,
    note,
  });
  incident.status = targetStatus;

  const action = targetStatus === 'resolved'
    ? ActivityActions.INCIDENT_RESOLVED
    : targetStatus === 'closed'
      ? ActivityActions.INCIDENT_CLOSED
      : ActivityActions.INCIDENT_STATUS_CHANGED;
  const description = targetStatus === 'resolved'
    ? 'Incident resolved'
    : targetStatus === 'closed'
      ? 'Incident closed'
      : 'Incident status changed';

  return saveIncidentWithActivity(incident, {
    actorId: user.id,
    action,
    description,
    metadata: {
      fromStatus: previousStatus,
      toStatus: targetStatus,
    },
  });
}

export async function addInvestigationNote(id, content, user) {
  const incident = await getMutableIncident(id, user);
  incident.investigationNotes.push({
    content,
    author: user.id,
    createdAt: new Date(),
  });

  const noteId = incident.investigationNotes[incident.investigationNotes.length - 1]._id.toString();
  return saveIncidentWithActivity(incident, {
    actorId: user.id,
    action: ActivityActions.INCIDENT_NOTE_ADDED,
    description: 'Investigation note added',
    metadata: { noteId },
  });
}
