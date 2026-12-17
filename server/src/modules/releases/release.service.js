import Release from './release.model.js';
import Service from '../services/service.model.js';
import { evaluateReadiness } from './readiness.engine.js';
import { ApiError } from '../../utils/ApiError.js';
import { ActivityActions, ActivityEntityTypes } from '../activity/activity.constants.js';
import { recordActivityBestEffort } from '../activity/activity.service.js';

const transitions = {
  draft: ['in_progress', 'cancelled'],
  in_progress: ['ready', 'blocked', 'cancelled'],
  blocked: ['in_progress', 'cancelled'],
  ready: ['deployed', 'in_progress', 'cancelled'],
  deployed: [],
  cancelled: [],
};

function toChecklistItemResponse(item) {
  return {
    id: item._id.toString(),
    title: item.title,
    description: item.description,
    required: item.required,
    status: item.status,
    notes: item.notes,
    updatedBy: item.updatedBy?.toString(),
    updatedAt: item.updatedAt,
  };
}

function toBlockerResponse(blocker) {
  return {
    id: blocker._id.toString(),
    title: blocker.title,
    description: blocker.description,
    severity: blocker.severity,
    status: blocker.status,
    createdBy: blocker.createdBy.toString(),
    resolvedBy: blocker.resolvedBy?.toString(),
    resolvedAt: blocker.resolvedAt,
  };
}

function toReleaseResponse(release) {
  return {
    id: release._id.toString(),
    service: release.service.toString(),
    version: release.version,
    description: release.description,
    status: release.status,
    createdBy: release.createdBy.toString(),
    checklist: release.checklist.map(toChecklistItemResponse),
    blockers: release.blockers.map(toBlockerResponse),
    readiness: {
      score: release.readiness.score,
      isReady: release.readiness.isReady,
      status: release.readiness.status,
      evaluatedAt: release.readiness.evaluatedAt,
      summary: {
        totalChecks: release.readiness.summary.totalChecks,
        passedChecks: release.readiness.summary.passedChecks,
        pendingChecks: release.readiness.summary.pendingChecks,
        failedChecks: release.readiness.summary.failedChecks,
        openBlockers: release.readiness.summary.openBlockers,
        criticalBlockers: release.readiness.summary.criticalBlockers,
        requiredChecks: release.readiness.summary.requiredChecks,
        incompleteRequiredChecks: release.readiness.summary.incompleteRequiredChecks,
        failedRequiredChecks: release.readiness.summary.failedRequiredChecks,
      },
    },
    createdAt: release.createdAt,
    updatedAt: release.updatedAt,
  };
}

function recalculateReadiness(release) {
  const readiness = evaluateReadiness(release);
  release.readiness = {
    ...readiness,
    evaluatedAt: new Date(),
  };

  if (release.status === 'ready' && !readiness.isReady) {
    release.status = 'in_progress';
  }

  return readiness;
}

function assertCanModify(release, user) {
  if (user.role !== 'admin' && release.createdBy.toString() !== user.id) {
    throw new ApiError(403, 'Only the release creator or an admin can modify this release');
  }

  if (release.status === 'deployed' || release.status === 'cancelled') {
    throw new ApiError(409, 'Deployed and cancelled releases cannot be modified');
  }
}

async function getMutableRelease(id, user) {
  const release = await Release.findById(id);
  if (!release) {
    throw new ApiError(404, 'Release not found');
  }

  assertCanModify(release, user);
  return release;
}

async function saveRelease(release) {
  try {
    await release.save();
    return toReleaseResponse(release);
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(409, 'A release with this version already exists for the service');
    }

    throw error;
  }
}

async function saveReleaseWithActivity(release, {
  actorId,
  action,
  description,
  metadata = {},
  previousStatus,
}) {
  const response = await saveRelease(release);

  await recordActivityBestEffort({
    actorId,
    action,
    entityType: ActivityEntityTypes.RELEASE,
    entityId: release._id,
    entityName: release.version,
    description,
    metadata,
  });

  if (previousStatus && previousStatus !== release.status) {
    await recordActivityBestEffort({
      actorId,
      action: ActivityActions.RELEASE_STATUS_CHANGED,
      entityType: ActivityEntityTypes.RELEASE,
      entityId: release._id,
      entityName: release.version,
      description: 'Release status changed after readiness recalculation',
      metadata: {
        fromStatus: previousStatus,
        toStatus: release.status,
      },
    });
  }

  return response;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function createRelease({ service, version, description, createdBy }) {
  const existingService = await Service.findById(service);
  if (!existingService) {
    throw new ApiError(404, 'Service not found');
  }
  if (existingService.isArchived || existingService.status === 'archived') {
    throw new ApiError(409, 'Cannot create a release for an archived service');
  }

  const release = new Release({ service, version, description, createdBy });
  recalculateReadiness(release);
  return saveReleaseWithActivity(release, {
    actorId: createdBy,
    action: ActivityActions.RELEASE_CREATED,
    description: 'Release created',
    metadata: {
      serviceId: service.toString(),
      version,
    },
  });
}

export async function listReleases({ page, limit, service, status, search }) {
  const filter = {};
  if (service) filter.service = service;
  if (status) filter.status = status;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { version: pattern },
      { description: pattern },
    ];
  }

  const skip = (page - 1) * limit;
  const [releases, total] = await Promise.all([
    Release.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit),
    Release.countDocuments(filter),
  ]);
  const totalPages = Math.ceil(total / limit);

  return {
    releases: releases.map(toReleaseResponse),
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

export async function findReleaseById(id) {
  const release = await Release.findById(id);
  if (!release) {
    throw new ApiError(404, 'Release not found');
  }

  return toReleaseResponse(release);
}

export async function updateRelease(id, changes, user) {
  const release = await getMutableRelease(id, user);
  if (Object.hasOwn(changes, 'version')) release.version = changes.version;
  if (Object.hasOwn(changes, 'description')) release.description = changes.description;
  return saveReleaseWithActivity(release, {
    actorId: user.id,
    action: ActivityActions.RELEASE_UPDATED,
    description: 'Release updated',
    metadata: { changedFields: Object.keys(changes) },
  });
}

export async function addChecklistItem(id, itemData, user) {
  const release = await getMutableRelease(id, user);
  const previousStatus = release.status;
  release.checklist.push({
    ...itemData,
    updatedBy: user.id,
    updatedAt: new Date(),
  });
  const itemId = release.checklist[release.checklist.length - 1]._id.toString();
  recalculateReadiness(release);
  return saveReleaseWithActivity(release, {
    actorId: user.id,
    action: ActivityActions.RELEASE_CHECKLIST_UPDATED,
    description: 'Release checklist item added',
    metadata: { itemId, operation: 'added' },
    previousStatus,
  });
}

export async function updateChecklistItem(id, itemId, changes, user) {
  const release = await getMutableRelease(id, user);
  const previousStatus = release.status;
  const item = release.checklist.id(itemId);
  if (!item) {
    throw new ApiError(404, 'Checklist item not found');
  }

  if (Object.hasOwn(changes, 'title')) item.title = changes.title;
  if (Object.hasOwn(changes, 'description')) item.description = changes.description;
  if (Object.hasOwn(changes, 'required')) item.required = changes.required;
  if (Object.hasOwn(changes, 'status')) item.status = changes.status;
  if (Object.hasOwn(changes, 'notes')) item.notes = changes.notes;
  item.updatedBy = user.id;
  item.updatedAt = new Date();
  recalculateReadiness(release);
  return saveReleaseWithActivity(release, {
    actorId: user.id,
    action: ActivityActions.RELEASE_CHECKLIST_UPDATED,
    description: 'Release checklist item updated',
    metadata: { itemId, operation: 'updated' },
    previousStatus,
  });
}

export async function removeChecklistItem(id, itemId, user) {
  const release = await getMutableRelease(id, user);
  const previousStatus = release.status;
  const item = release.checklist.id(itemId);
  if (!item) {
    throw new ApiError(404, 'Checklist item not found');
  }

  release.checklist.pull(itemId);
  recalculateReadiness(release);
  return saveReleaseWithActivity(release, {
    actorId: user.id,
    action: ActivityActions.RELEASE_CHECKLIST_UPDATED,
    description: 'Release checklist item removed',
    metadata: { itemId, operation: 'removed' },
    previousStatus,
  });
}

export async function addBlocker(id, blockerData, user) {
  const release = await getMutableRelease(id, user);
  const previousStatus = release.status;
  release.blockers.push({
    ...blockerData,
    createdBy: user.id,
    status: 'open',
  });
  recalculateReadiness(release);
  return saveReleaseWithActivity(release, {
    actorId: user.id,
    action: ActivityActions.RELEASE_UPDATED,
    description: 'Release blocker added',
    metadata: { changedFields: ['blockers'] },
    previousStatus,
  });
}

export async function resolveBlocker(id, blockerId, user) {
  const release = await getMutableRelease(id, user);
  const previousStatus = release.status;
  const blocker = release.blockers.id(blockerId);
  if (!blocker) {
    throw new ApiError(404, 'Blocker not found');
  }
  if (blocker.status === 'resolved') {
    throw new ApiError(409, 'Blocker is already resolved');
  }

  blocker.status = 'resolved';
  blocker.resolvedBy = user.id;
  blocker.resolvedAt = new Date();
  recalculateReadiness(release);
  return saveReleaseWithActivity(release, {
    actorId: user.id,
    action: ActivityActions.RELEASE_UPDATED,
    description: 'Release blocker resolved',
    metadata: { changedFields: ['blockers'] },
    previousStatus,
  });
}

export async function evaluateRelease(id, user) {
  const release = await getMutableRelease(id, user);
  recalculateReadiness(release);
  return saveReleaseWithActivity(release, {
    actorId: user.id,
    action: ActivityActions.RELEASE_EVALUATED,
    description: 'Release readiness evaluated',
    metadata: {
      score: release.readiness.score,
      isReady: release.readiness.isReady,
      readinessStatus: release.readiness.status,
    },
  });
}

export async function transitionRelease(id, targetStatus, user) {
  const release = await getMutableRelease(id, user);
  const allowedTargets = transitions[release.status];
  if (!allowedTargets.includes(targetStatus)) {
    throw new ApiError(
      409,
      `Invalid release status transition from ${release.status} to ${targetStatus}`,
    );
  }

  const fromStatus = release.status;
  const readiness = evaluateReadiness(release);
  if ((targetStatus === 'ready' || targetStatus === 'deployed') && !readiness.isReady) {
    throw new ApiError(409, 'Release readiness conditions must pass before this transition');
  }

  release.readiness = {
    ...readiness,
    evaluatedAt: new Date(),
  };
  release.status = targetStatus;
  return saveReleaseWithActivity(release, {
    actorId: user.id,
    action: targetStatus === 'deployed'
      ? ActivityActions.RELEASE_DEPLOYED
      : ActivityActions.RELEASE_STATUS_CHANGED,
    description: targetStatus === 'deployed' ? 'Release deployed' : 'Release status changed',
    metadata: {
      fromStatus,
      toStatus: targetStatus,
    },
  });
}
