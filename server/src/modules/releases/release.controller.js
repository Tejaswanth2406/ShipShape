import * as releaseService from './release.service.js';

export async function create(req, res) {
  const release = await releaseService.createRelease({
    ...req.body,
    createdBy: req.user.id,
  });

  res.status(201).json({
    success: true,
    message: 'Release created successfully',
    data: { release },
  });
}

export async function list(req, res) {
  const data = await releaseService.listReleases(req.validatedQuery);

  res.status(200).json({
    success: true,
    message: 'Releases retrieved successfully',
    data,
  });
}

export async function getById(req, res) {
  const release = await releaseService.findReleaseById(req.validatedParams.id);

  res.status(200).json({
    success: true,
    message: 'Release retrieved successfully',
    data: { release },
  });
}

export async function update(req, res) {
  const release = await releaseService.updateRelease(
    req.validatedParams.id,
    req.body,
    req.user,
  );

  res.status(200).json({
    success: true,
    message: 'Release updated successfully',
    data: { release },
  });
}

export async function addChecklistItem(req, res) {
  const release = await releaseService.addChecklistItem(
    req.validatedParams.id,
    req.body,
    req.user,
  );

  res.status(201).json({
    success: true,
    message: 'Checklist item added successfully',
    data: { release },
  });
}

export async function updateChecklistItem(req, res) {
  const release = await releaseService.updateChecklistItem(
    req.validatedParams.id,
    req.validatedParams.itemId,
    req.body,
    req.user,
  );

  res.status(200).json({
    success: true,
    message: 'Checklist item updated successfully',
    data: { release },
  });
}

export async function removeChecklistItem(req, res) {
  const release = await releaseService.removeChecklistItem(
    req.validatedParams.id,
    req.validatedParams.itemId,
    req.user,
  );

  res.status(200).json({
    success: true,
    message: 'Checklist item removed successfully',
    data: { release },
  });
}

export async function addBlocker(req, res) {
  const release = await releaseService.addBlocker(
    req.validatedParams.id,
    req.body,
    req.user,
  );

  res.status(201).json({
    success: true,
    message: 'Blocker added successfully',
    data: { release },
  });
}

export async function resolveBlocker(req, res) {
  const release = await releaseService.resolveBlocker(
    req.validatedParams.id,
    req.validatedParams.blockerId,
    req.user,
  );

  res.status(200).json({
    success: true,
    message: 'Blocker resolved successfully',
    data: { release },
  });
}

export async function evaluate(req, res) {
  const release = await releaseService.evaluateRelease(
    req.validatedParams.id,
    req.user,
  );

  res.status(200).json({
    success: true,
    message: 'Release readiness evaluated successfully',
    data: { release },
  });
}

export async function transition(req, res) {
  const release = await releaseService.transitionRelease(
    req.validatedParams.id,
    req.body.status,
    req.user,
  );

  res.status(200).json({
    success: true,
    message: 'Release status updated successfully',
    data: { release },
  });
}
