import { Router } from 'express';
import * as activityController from './activity.controller.js';
import {
  activityIdParamsSchema,
  activityListQuerySchema,
} from './activity.validation.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

const router = Router();

router.get(
  '/',
  validateRequest(activityListQuerySchema, { source: 'query', target: 'validatedQuery' }),
  authenticate,
  asyncHandler(activityController.list),
);
router.get(
  '/:id',
  validateRequest(activityIdParamsSchema, { source: 'params', target: 'validatedParams' }),
  authenticate,
  asyncHandler(activityController.getById),
);

export default router;
