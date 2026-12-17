import { z } from 'zod';

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);
const descriptionSchema = z.string().trim().max(2000);
const itemDescriptionSchema = z.string().trim().max(1000);
const checklistTitleSchema = z.string().trim().min(1).max(200);
const releaseStatuses = [
  'draft',
  'in_progress',
  'ready',
  'blocked',
  'deployed',
  'cancelled',
];

export const releaseIdParamsSchema = z.object({
  id: objectIdSchema,
}).strict();

export const checklistItemParamsSchema = z.object({
  id: objectIdSchema,
  itemId: objectIdSchema,
}).strict();

export const blockerParamsSchema = z.object({
  id: objectIdSchema,
  blockerId: objectIdSchema,
}).strict();

export const createReleaseSchema = z.object({
  service: objectIdSchema,
  version: z.string().trim().min(1).max(100),
  description: descriptionSchema.optional(),
}).strict();

export const updateReleaseSchema = z.object({
  version: z.string().trim().min(1).max(100).optional(),
  description: descriptionSchema.optional(),
}).strict().refine((release) => Object.keys(release).length > 0);

export const releaseListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  service: objectIdSchema.optional(),
  status: z.enum(releaseStatuses).optional(),
  search: z.string().trim().min(1).max(100).optional(),
}).strict();

export const createChecklistItemSchema = z.object({
  title: checklistTitleSchema,
  description: itemDescriptionSchema.optional(),
  required: z.boolean().default(true),
}).strict();

export const updateChecklistItemSchema = z.object({
  title: checklistTitleSchema.optional(),
  description: itemDescriptionSchema.optional(),
  required: z.boolean().optional(),
  status: z.enum(['pending', 'passed', 'failed']).optional(),
  notes: itemDescriptionSchema.optional(),
}).strict().refine((item) => Object.keys(item).length > 0);

export const createBlockerSchema = z.object({
  title: checklistTitleSchema,
  description: itemDescriptionSchema.optional(),
  severity: z.enum(['low', 'medium', 'high', 'critical']),
}).strict();

export const transitionReleaseSchema = z.object({
  status: z.enum(releaseStatuses),
}).strict();

export const emptyBodySchema = z.preprocess(
  (body) => (body === undefined ? {} : body),
  z.object({}).strict(),
);
