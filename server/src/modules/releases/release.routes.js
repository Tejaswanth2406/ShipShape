import { Router } from 'express';
import * as releaseController from './release.controller.js';
import {
  blockerParamsSchema,
  checklistItemParamsSchema,
  createBlockerSchema,
  createChecklistItemSchema,
  createReleaseSchema,
  emptyBodySchema,
  releaseIdParamsSchema,
  releaseListQuerySchema,
  transitionReleaseSchema,
  updateChecklistItemSchema,
  updateReleaseSchema,
} from './release.validation.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

const router = Router();
const validateReleaseId = validateRequest(releaseIdParamsSchema, {
  source: 'params',
  target: 'validatedParams',
});
const validateChecklistParams = validateRequest(checklistItemParamsSchema, {
  source: 'params',
  target: 'validatedParams',
});
const validateBlockerParams = validateRequest(blockerParamsSchema, {
  source: 'params',
  target: 'validatedParams',
});

router.get(
  '/',
  validateRequest(releaseListQuerySchema, { source: 'query', target: 'validatedQuery' }),
  authenticate,
  asyncHandler(releaseController.list),
);
router.post(
  '/',
  validateRequest(createReleaseSchema),
  authenticate,
  asyncHandler(releaseController.create),
);
router.get(
  '/:id',
  validateReleaseId,
  authenticate,
  asyncHandler(releaseController.getById),
);
router.patch(
  '/:id',
  validateReleaseId,
  validateRequest(updateReleaseSchema),
  authenticate,
  asyncHandler(releaseController.update),
);
router.post(
  '/:id/checklist',
  validateReleaseId,
  validateRequest(createChecklistItemSchema),
  authenticate,
  asyncHandler(releaseController.addChecklistItem),
);
router.patch(
  '/:id/checklist/:itemId',
  validateChecklistParams,
  validateRequest(updateChecklistItemSchema),
  authenticate,
  asyncHandler(releaseController.updateChecklistItem),
);
router.delete(
  '/:id/checklist/:itemId',
  validateChecklistParams,
  validateRequest(emptyBodySchema),
  authenticate,
  asyncHandler(releaseController.removeChecklistItem),
);
router.post(
  '/:id/blockers',
  validateReleaseId,
  validateRequest(createBlockerSchema),
  authenticate,
  asyncHandler(releaseController.addBlocker),
);
router.patch(
  '/:id/blockers/:blockerId/resolve',
  validateBlockerParams,
  validateRequest(emptyBodySchema),
  authenticate,
  asyncHandler(releaseController.resolveBlocker),
);
router.post(
  '/:id/evaluate',
  validateReleaseId,
  validateRequest(emptyBodySchema),
  authenticate,
  asyncHandler(releaseController.evaluate),
);
router.post(
  '/:id/transition',
  validateReleaseId,
  validateRequest(transitionReleaseSchema),
  authenticate,
  asyncHandler(releaseController.transition),
);

export default router;
