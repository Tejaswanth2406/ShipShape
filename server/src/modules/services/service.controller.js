import * as serviceService from './service.service.js';
import { ApiError } from '../../utils/ApiError.js';

export async function list(req, res) {
  const data = await serviceService.listServices(req.validatedQuery);

  res.status(200).json({
    success: true,
    message: 'Services retrieved successfully',
    data,
  });
}

export async function create(req, res) {
  const service = await serviceService.createService({
    ...req.body,
    createdBy: req.user.id,
  });

  res.status(201).json({
    success: true,
    message: 'Service created successfully',
    data: { service },
  });
}

export async function getById(req, res) {
  const service = await serviceService.findServiceById(req.validatedParams.id);
  if (!service) throw new ApiError(404, 'Service not found');

  res.status(200).json({
    success: true,
    message: 'Service retrieved successfully',
    data: { service },
  });
}

export async function update(req, res) {
  const service = await serviceService.updateService(
    req.validatedParams.id,
    req.body,
    req.user.id,
  );
  if (!service) throw new ApiError(404, 'Service not found');

  res.status(200).json({
    success: true,
    message: 'Service updated successfully',
    data: { service },
  });
}

export async function remove(req, res) {
  const service = await serviceService.deleteService(req.validatedParams.id, req.user.id);
  if (!service) throw new ApiError(404, 'Service not found');

  res.status(200).json({
    success: true,
    message: 'Service deleted successfully',
    data: { service },
  });
}
