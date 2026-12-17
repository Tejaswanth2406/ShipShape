import { createHash } from 'node:crypto';
import Service from './service.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { ActivityActions, ActivityEntityTypes } from '../activity/activity.constants.js';
import { recordActivityBestEffort } from '../activity/activity.service.js';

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
    isArchived: service.isArchived === true || service.status === 'archived',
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
      isArchived: serviceData.status === 'archived',
      createdBy,
    });
  } catch (error) {
    handleSlugConflict(error);
  }

  await recordActivityBestEffort({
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

  if (status === 'archived') {
    filter.status = 'archived';
  } else {
    filter.isArchived = { $ne: true };
    filter.status = status || { $ne: 'archived' };
  }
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
  if (previousService.isArchived || previousService.status === 'archived') {
    throw new ApiError(409, 'Archived services cannot be updated');
  }

  const updates = { ...changes };
  if (updates.status === 'archived') {
    updates.isArchived = true;
  }
  if (Object.hasOwn(updates, 'name')) {
    updates.slug = createSlug(updates.name);
  }

  let service;
  try {
    service = await Service.findOneAndUpdate(
      { _id: id, isArchived: { $ne: true }, status: { $ne: 'archived' } },
      updates,
      {
        returnDocument: 'after',
        runValidators: true,
      },
    );
  } catch (error) {
    handleSlugConflict(error);
  }

  if (!service) {
    const currentService = await Service.findById(id);
    if (!currentService) return null;
    throw new ApiError(409, 'Archived services cannot be updated');
  }

  const isNewlyArchived = previousService.status !== 'archived' && service.status === 'archived';
  await recordActivityBestEffort({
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

export async function archiveService(id, actorId) {
  const service = await Service.findById(id);
  if (!service) return null;
  if (service.isArchived || service.status === 'archived') {
    throw new ApiError(409, 'Service is already archived');
  }

  const archivedService = await Service.findOneAndUpdate(
    { _id: id, isArchived: { $ne: true }, status: { $ne: 'archived' } },
    { $set: { isArchived: true, status: 'archived' } },
    { returnDocument: 'after', runValidators: true },
  );
  if (!archivedService) {
    const currentService = await Service.findById(id);
    if (!currentService) return null;
    throw new ApiError(409, 'Service is already archived');
  }

  await recordActivityBestEffort({
    actorId,
    action: ActivityActions.SERVICE_ARCHIVED,
    entityType: ActivityEntityTypes.SERVICE,
    entityId: archivedService._id,
    entityName: archivedService.name,
    description: 'Service archived',
    metadata: { slug: archivedService.slug },
  });
  return toServiceResponse(archivedService);
}
