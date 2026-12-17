import { z } from 'zod';

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);
const titleSchema = z.string().trim().min(1).max(200);
const descriptionSchema = z.string().trim().min(1).max(5000);
const resolutionSchema = z.string().trim().min(1).max(4000);
const historyNoteSchema = z.string().trim().max(1000);
const statuses = ['open', 'investigating', 'monitoring', 'resolved', 'closed'];

export const incidentIdParamsSchema = z.object({
  id: objectIdSchema,
}).strict();

export const createIncidentSchema = z.object({
  title: titleSchema,
  description: descriptionSchema,
  service: objectIdSchema,
  release: objectIdSchema.optional(),
  severity: z.enum(['low', 'medium', 'high', 'critical']),
  assignedTo: objectIdSchema.nullable().optional(),
}).strict();

export const updateIncidentSchema = z.object({
  title: titleSchema.optional(),
  description: descriptionSchema.optional(),
  severity: z.enum(['low', 'medium', 'high', 'critical']).optional(),
}).strict().refine((incident) => Object.keys(incident).length > 0);

export const assignIncidentSchema = z.object({
  assignedTo: objectIdSchema.nullable(),
}).strict();

export const incidentListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  service: objectIdSchema.optional(),
  release: objectIdSchema.optional(),
  severity: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  status: z.enum(statuses).optional(),
  assignedTo: objectIdSchema.optional(),
  search: z.string().trim().min(1).max(100).optional(),
}).strict();

export const incidentTransitionSchema = z.object({
  status: z.enum(statuses),
  note: historyNoteSchema.optional(),
  resolution: resolutionSchema.optional(),
}).strict().superRefine((transition, context) => {
  if (transition.status === 'resolved' && !transition.resolution) {
    context.addIssue({
      code: 'custom',
      path: ['resolution'],
      message: 'A non-empty resolution is required',
    });
  }
  if (transition.status !== 'resolved' && transition.resolution !== undefined) {
    context.addIssue({
      code: 'custom',
      path: ['resolution'],
      message: 'Resolution is only accepted when resolving an incident',
    });
  }
});

export const resolveIncidentSchema = z.object({
  resolution: resolutionSchema,
}).strict();

export const closeIncidentSchema = z.preprocess(
  (body) => (body === undefined ? {} : body),
  z.object({
    note: historyNoteSchema.optional(),
  }).strict(),
);

export const investigationNoteSchema = z.object({
  content: z.string().trim().min(1).max(4000),
}).strict();
