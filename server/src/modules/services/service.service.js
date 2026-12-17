import { createHash } from 'node:crypto';
import Service from './service.model.js';
import Release from '../releases/release.model.js';
import Incident from '../incidents/incident.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { ActivityActions, ActivityEntityTypes } from '../activity/activity.constants.js';
import { recordActivity } from '../activity/activity.service.js';

function createSlug(name) {
  const slug = name.normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  if (slug) return slug;

  const normalizedName = name.trim().normalize('NFC').toLowerCase();
  const suffix = createHash('sha256').update(normalizedName).digest('hex').slice(0, 12);
  return `service-${suffix}`;
}

function toServiceResponse(service) {
  return {
    id: service._id.toString(),
    name: service.name,
    slug: service.slug,
    description: service.description,
    repositoryUrl: service.repositoryUrl,
    owner: service.owner,
    status: service.status,
    createdBy: service.createdBy.toString(),
    createdAt: service.createdAt,
    updatedAt: service.updatedAt,
  };
}

function handleSlugConflict(error) {
  if (error?.code === 11000) {
    throw new ApiError(409, 'A service with this name or slug already exists');
  }

  throw error;
}

export async function createService({ createdBy, ...serviceData }) {
  let service;
  try {
    service = await Service.create({
      ...serviceData,
      slug: createSlug(serviceData.name),
      createdBy,
    });
  } catch (error) {
    handleSlugConflict(error);
  }

  await recordActivity({
    actorId: createdBy,
    action: ActivityActions.SERVICE_CREATED,
    entityType: ActivityEntityTypes.SERVICE,
    entityId: service._id,
    entityName: service.name,
    description: 'Service created',
    metadata: { slug: service.slug },
  });

  return toServiceResponse(service);
}

export async function listServices({ page, limit, search, status }) {
  const filter = {};

  if (status) filter.status = status;
  if (search) {
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(escapedSearch, 'i');
    filter.$or = [
      { name: pattern },
      { description: pattern },
    ];
  }

  const skip = (page - 1) * limit;
  const [services, total] = await Promise.all([
    Service.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit),
    Service.countDocuments(filter),
  ]);
  const totalPages = Math.ceil(total / limit);

  return {
    services: services.map(toServiceResponse),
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

export async function findServiceById(id) {
  const service = await Service.findById(id);
  return service ? toServiceResponse(service) : null;
}

export async function updateService(id, changes, actorId) {
  const previousService = await Service.findById(id);
  if (!previousService) return null;

  const updates = { ...changes };
  if (Object.hasOwn(updates, 'name')) {
    updates.slug = createSlug(updates.name);
  }

  let service;
  try {
    service = await Service.findByIdAndUpdate(id, updates, {
      returnDocument: 'after',
      runValidators: true,
    });
  } catch (error) {
    handleSlugConflict(error);
  }

  if (!service) return null;

  const isNewlyArchived = previousService.status !== 'archived' && service.status === 'archived';
  await recordActivity({
    actorId,
    action: isNewlyArchived ? ActivityActions.SERVICE_ARCHIVED : ActivityActions.SERVICE_UPDATED,
    entityType: ActivityEntityTypes.SERVICE,
    entityId: service._id,
    entityName: service.name,
    description: isNewlyArchived ? 'Service archived' : 'Service updated',
    metadata: isNewlyArchived ? {} : { changedFields: Object.keys(changes) },
  });

  return toServiceResponse(service);
}

export async function deleteService(id, actorId) {
  const service = await Service.findById(id);
  if (!service) return null;

  const hasIncidents = await Incident.exists({ service: service._id });
  if (hasIncidents) {
    throw new ApiError(409, 'Cannot delete a service that has associated incidents');
  }

  const hasReleases = await Release.exists({ service: service._id });
  if (hasReleases) {
    throw new ApiError(409, 'Cannot delete a service that has associated releases');
  }

  await service.deleteOne();
  await recordActivity({
    actorId,
    action: ActivityActions.SERVICE_DELETED,
    entityType: ActivityEntityTypes.SERVICE,
    entityId: service._id,
    entityName: service.name,
    description: 'Service deleted',
    metadata: { slug: service.slug },
  });
  return toServiceResponse(service);
}
