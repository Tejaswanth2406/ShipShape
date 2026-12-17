import { Router } from 'express';
import * as incidentController from './incident.controller.js';
import {
  assignIncidentSchema,
  closeIncidentSchema,
  createIncidentSchema,
  incidentIdParamsSchema,
  incidentListQuerySchema,
  incidentTransitionSchema,
  investigationNoteSchema,
  resolveIncidentSchema,
  updateIncidentSchema,
} from './incident.validation.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

const router = Router();
const validateIncidentId = validateRequest(incidentIdParamsSchema, {
  source: 'params',
  target: 'validatedParams',
});

router.get(
  '/',
  validateRequest(incidentListQuerySchema, { source: 'query', target: 'validatedQuery' }),
  authenticate,
  asyncHandler(incidentController.list),
);
router.post(
  '/',
  validateRequest(createIncidentSchema),
  authenticate,
  asyncHandler(incidentController.create),
);
router.get(
  '/:id',
  validateIncidentId,
  authenticate,
  asyncHandler(incidentController.getById),
);
router.patch(
  '/:id',
  validateIncidentId,
  validateRequest(updateIncidentSchema),
  authenticate,
  asyncHandler(incidentController.update),
);
router.patch(
  '/:id/assign',
  validateIncidentId,
  validateRequest(assignIncidentSchema),
  authenticate,
  asyncHandler(incidentController.assign),
);
router.post(
  '/:id/transition',
  validateIncidentId,
  validateRequest(incidentTransitionSchema),
  authenticate,
  asyncHandler(incidentController.transition),
);
router.post(
  '/:id/notes',
  validateIncidentId,
  validateRequest(investigationNoteSchema),
  authenticate,
  asyncHandler(incidentController.addNote),
);
router.post(
  '/:id/resolve',
  validateIncidentId,
  validateRequest(resolveIncidentSchema),
  authenticate,
  asyncHandler(incidentController.resolve),
);
router.post(
  '/:id/close',
  validateIncidentId,
  validateRequest(closeIncidentSchema),
  authenticate,
  asyncHandler(incidentController.close),
);

export default router;
