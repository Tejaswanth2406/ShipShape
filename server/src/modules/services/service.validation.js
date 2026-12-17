import { z } from 'zod';

const nameSchema = z.string().trim().min(2).max(120);
const descriptionSchema = z.string().trim().max(2000);
const ownerSchema = z.string().trim().max(120);
const repositoryUrlSchema = z.string()
  .trim()
  .url()
  .max(2048)
  .refine((value) => {
    try {
      const url = new URL(value);
      return (url.protocol === 'http:' || url.protocol === 'https:')
        && !url.username
        && !url.password;
    } catch {
      return false;
    }
  }, 'Repository URL must be a valid HTTP or HTTPS URL without embedded credentials');

export const createServiceSchema = z.object({
  name: nameSchema,
  description: descriptionSchema.optional(),
  repositoryUrl: repositoryUrlSchema.optional(),
  owner: ownerSchema.optional(),
  status: z.enum(['active', 'archived']).optional(),
}).strict();

export const updateServiceSchema = z.object({
  name: nameSchema.optional(),
  description: descriptionSchema.optional(),
  repositoryUrl: repositoryUrlSchema.optional(),
  owner: ownerSchema.optional(),
  status: z.enum(['active', 'archived']).optional(),
}).strict().refine((service) => Object.keys(service).length > 0);

export const serviceIdSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i),
}).strict();

export const serviceListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().min(1).max(100).optional(),
  status: z.enum(['active', 'archived']).optional(),
}).strict();
