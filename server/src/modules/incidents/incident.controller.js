import * as incidentService from './incident.service.js';

export async function create(req, res) {
  const incident = await incidentService.createIncident({
    ...req.body,
    reportedBy: req.user.id,
  });

  res.status(201).json({
    success: true,
    message: 'Incident reported successfully',
    data: { incident },
  });
}

export async function list(req, res) {
  const data = await incidentService.listIncidents(req.validatedQuery);

  res.status(200).json({
    success: true,
    message: 'Incidents retrieved successfully',
    data,
  });
}

export async function getById(req, res) {
  const incident = await incidentService.findIncidentById(req.validatedParams.id);

  res.status(200).json({
    success: true,
    message: 'Incident retrieved successfully',
    data: { incident },
  });
}

export async function update(req, res) {
  const incident = await incidentService.updateIncident(
    req.validatedParams.id,
    req.body,
    req.user,
  );

  res.status(200).json({
    success: true,
    message: 'Incident updated successfully',
    data: { incident },
  });
}

export async function assign(req, res) {
  const incident = await incidentService.assignIncident(
    req.validatedParams.id,
    req.body.assignedTo,
    req.user,
  );

  res.status(200).json({
    success: true,
    message: 'Incident assignment updated successfully',
    data: { incident },
  });
}

export async function transition(req, res) {
  const incident = await incidentService.transitionIncident(
    req.validatedParams.id,
    req.body.status,
    req.user,
    { note: req.body.note, resolution: req.body.resolution },
  );

  res.status(200).json({
    success: true,
    message: 'Incident status updated successfully',
    data: { incident },
  });
}

export async function addNote(req, res) {
  const incident = await incidentService.addInvestigationNote(
    req.validatedParams.id,
    req.body.content,
    req.user,
  );

  res.status(201).json({
    success: true,
    message: 'Investigation note added successfully',
    data: { incident },
  });
}

export async function resolve(req, res) {
  const incident = await incidentService.transitionIncident(
    req.validatedParams.id,
    'resolved',
    req.user,
    { resolution: req.body.resolution },
  );

  res.status(200).json({
    success: true,
    message: 'Incident resolved successfully',
    data: { incident },
  });
}

export async function close(req, res) {
  const incident = await incidentService.transitionIncident(
    req.validatedParams.id,
    'closed',
    req.user,
    { note: req.body.note },
  );

  res.status(200).json({
    success: true,
    message: 'Incident closed successfully',
    data: { incident },
  });
}
