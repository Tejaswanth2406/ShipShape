import { z } from 'zod';
import Activity from './activity.model.js';
import { ActivityActionEntityTypes, ActivityActions } from './activity.constants.js';
import { ApiError } from '../../utils/ApiError.js';
import { logger } from '../../config/logger.js';

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);
const changedFieldsSchema = z.array(z.enum([
  'name',
  'description',
  'repositoryUrl',
  'owner',
  'status',
  'version',
  'title',
  'severity',
  'blockers',
])).max(8);
const releaseStatuses = z.enum([
  'draft',
  'in_progress',
  'ready',
  'blocked',
  'deployed',
  'cancelled',
]);
const incidentStatuses = z.enum([
  'open',
  'investigating',
  'monitoring',
  'resolved',
  'closed',
]);

const metadataSchemas = {
  [ActivityActions.AUTH_REGISTERED]: z.object({
    role: z.enum(['admin', 'member']).optional(),
  }),
  [ActivityActions.AUTH_LOGGED_IN]: z.object({}),
  [ActivityActions.SERVICE_CREATED]: z.object({
    slug: z.string().max(140).optional(),
  }),
  [ActivityActions.SERVICE_UPDATED]: z.object({
    changedFields: changedFieldsSchema.optional(),
  }),
  [ActivityActions.SERVICE_ARCHIVED]: z.object({
    slug: z.string().max(140).optional(),
  }),
  [ActivityActions.SERVICE_DELETED]: z.object({
    slug: z.string().max(140).optional(),
  }),
  [ActivityActions.RELEASE_CREATED]: z.object({
    serviceId: objectIdSchema.optional(),
    version: z.string().max(100).optional(),
  }),
  [ActivityActions.RELEASE_UPDATED]: z.object({
    changedFields: changedFieldsSchema.optional(),
  }),
  [ActivityActions.RELEASE_CHECKLIST_UPDATED]: z.object({
    itemId: objectIdSchema.optional(),
    operation: z.enum(['added', 'updated', 'removed', 'blocker_added', 'blocker_resolved']).optional(),
  }),
  [ActivityActions.RELEASE_EVALUATED]: z.object({
    score: z.number().int().min(0).max(100).optional(),
    isReady: z.boolean().optional(),
    readinessStatus: z.enum(['in_progress', 'blocked', 'ready']).optional(),
  }),
  [ActivityActions.RELEASE_STATUS_CHANGED]: z.object({
    fromStatus: releaseStatuses.optional(),
    toStatus: releaseStatuses.optional(),
  }),
  [ActivityActions.RELEASE_DEPLOYED]: z.object({
    fromStatus: releaseStatuses.optional(),
    toStatus: z.literal('deployed').optional(),
  }),
  [ActivityActions.INCIDENT_CREATED]: z.object({
    incidentNumber: z.string().max(40).optional(),
    serviceId: objectIdSchema.optional(),
    severity: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  }),
  [ActivityActions.INCIDENT_UPDATED]: z.object({
    changedFields: changedFieldsSchema.optional(),
  }),
  [ActivityActions.INCIDENT_ASSIGNED]: z.object({
    assignedTo: objectIdSchema.nullable().optional(),
  }),
  [ActivityActions.INCIDENT_STATUS_CHANGED]: z.object({
    fromStatus: incidentStatuses.optional(),
    toStatus: incidentStatuses.optional(),
  }),
  [ActivityActions.INCIDENT_NOTE_ADDED]: z.object({
    noteId: objectIdSchema.optional(),
  }),
  [ActivityActions.INCIDENT_RESOLVED]: z.object({
    fromStatus: incidentStatuses.optional(),
    toStatus: z.literal('resolved').optional(),
  }),
  [ActivityActions.INCIDENT_CLOSED]: z.object({
    fromStatus: incidentStatuses.optional(),
    toStatus: z.literal('closed').optional(),
  }),
};

function toActivityResponse(activity) {
  return {
    id: activity._id.toString(),
    actor: activity.actor?.toString() ?? null,
    action: activity.action,
    entityType: activity.entityType,
    entityId: activity.entityId.toString(),
    entityName: activity.entityName,
    description: activity.description,
    metadata: activity.metadata ?? {},
    createdAt: activity.createdAt,
  };
}

export async function recordActivity({
  actorId,
  action,
  entityType,
  entityId,
  entityName,
  description,
  metadata = {},
}) {
  if (!Object.hasOwn(metadataSchemas, action)) {
    throw new ApiError(400, 'Unsupported activity action');
  }
  if (!Object.hasOwn(ActivityActionEntityTypes, action)
    || ActivityActionEntityTypes[action] !== entityType) {
    throw new ApiError(400, 'Activity action does not match entity type');
  }
  if ((actorId !== undefined && !objectIdSchema.safeParse(actorId).success)
    || !objectIdSchema.safeParse(String(entityId)).success) {
    throw new ApiError(400, 'Invalid activity reference');
  }

  const validatedMetadata = metadataSchemas[action].safeParse(metadata);
  if (!validatedMetadata.success) {
    throw new ApiError(400, 'Invalid activity metadata');
  }

  const activity = await Activity.create({
    actor: actorId,
    action,
    entityType,
    entityId,
    entityName,
    description,
    metadata: validatedMetadata.data,
    createdAt: new Date(),
  });

  return toActivityResponse(activity);
}

export async function recordActivityBestEffort(event) {
  try {
    await recordActivity(event);
    return true;
  } catch (error) {
    logger.warn({
      action: event.action,
      entityType: event.entityType,
      errorName: error?.name,
    }, 'Activity record failed; domain operation remains successful');
    return false;
  }
}

export async function listActivity({
  page,
  limit,
  action,
  entityType,
  entityId,
  actor,
  startDate,
  endDate,
}) {
  const filter = {};
  if (action) filter.action = action;
  if (entityType) filter.entityType = entityType;
  if (entityId) filter.entityId = entityId;
  if (actor) filter.actor = actor;

  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = new Date(startDate);
    if (endDate) filter.createdAt.$lte = new Date(endDate);
  }

  const skip = (page - 1) * limit;
  const [activities, total] = await Promise.all([
    Activity.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit),
    Activity.countDocuments(filter),
  ]);
  const totalPages = Math.ceil(total / limit);

  return {
    activities: activities.map(toActivityResponse),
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

export async function findActivityById(id) {
  const activity = await Activity.findById(id);
  if (!activity) {
    throw new ApiError(404, 'Activity not found');
  }

  return toActivityResponse(activity);
}
