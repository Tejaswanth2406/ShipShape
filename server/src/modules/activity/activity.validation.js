import { z } from 'zod';
import {
  activityActionValues,
  activityEntityTypeValues,
} from './activity.constants.js';

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);
const dateTimeSchema = z.string().datetime({ offset: true });

export const activityIdParamsSchema = z.object({
  id: objectIdSchema,
}).strict();

export const activityListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  action: z.enum(activityActionValues).optional(),
  entityType: z.enum(activityEntityTypeValues).optional(),
  entityId: objectIdSchema.optional(),
  actor: objectIdSchema.optional(),
  startDate: dateTimeSchema.optional(),
  endDate: dateTimeSchema.optional(),
}).strict().superRefine((query, context) => {
  if (query.startDate && query.endDate
    && Date.parse(query.startDate) > Date.parse(query.endDate)) {
    context.addIssue({
      code: 'custom',
      path: ['endDate'],
      message: 'endDate must be on or after startDate',
    });
  }
});
