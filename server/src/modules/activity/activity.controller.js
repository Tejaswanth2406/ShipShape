import * as activityService from './activity.service.js';

export async function list(req, res) {
  const data = await activityService.listActivity(req.validatedQuery);

  res.status(200).json({
    success: true,
    message: 'Activity timeline retrieved successfully',
    data,
  });
}

export async function getById(req, res) {
  const activity = await activityService.findActivityById(req.validatedParams.id);

  res.status(200).json({
    success: true,
    message: 'Activity retrieved successfully',
    data: { activity },
  });
}
