import { Router } from 'express';
import * as serviceController from './service.controller.js';
import {
  createServiceSchema,
  serviceIdSchema,
  serviceListQuerySchema,
  updateServiceSchema,
} from './service.validation.js';
import { authenticate } from '../../middleware/authenticate.js';
import { authorizeRoles } from '../../middleware/authorizeRoles.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

const router = Router();
const validateServiceId = validateRequest(serviceIdSchema, {
  source: 'params',
  target: 'validatedParams',
});

router.get(
  '/',
  validateRequest(serviceListQuerySchema, { source: 'query', target: 'validatedQuery' }),
  authenticate,
  asyncHandler(serviceController.list),
);
router.post(
  '/',
  validateRequest(createServiceSchema),
  authenticate,
  asyncHandler(serviceController.create),
);
router.get(
  '/:id',
  validateServiceId,
  authenticate,
  asyncHandler(serviceController.getById),
);
router.patch(
  '/:id',
  validateServiceId,
  validateRequest(updateServiceSchema),
  authenticate,
  asyncHandler(serviceController.update),
);
router.delete(
  '/:id',
  validateServiceId,
  authenticate,
  authorizeRoles('admin'),
  asyncHandler(serviceController.archive),
);

export default router;
