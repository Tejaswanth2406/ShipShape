import { z } from 'zod';
import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { logger } from '../config/logger.js';
import User from '../modules/users/user.model.js';

const credentialsSchema = z.object({
  ADMIN_NAME: z.string().trim().min(2).max(100),
  ADMIN_EMAIL: z.string().trim().email().max(254),
  ADMIN_PASSWORD: z.string()
    .min(8)
    .refine((password) => Buffer.byteLength(password, 'utf8') <= 72),
});

const credentials = credentialsSchema.safeParse(process.env);

if (!credentials.success) {
  logger.error('Admin seed requires valid ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD values');
  process.exitCode = 1;
} else {
  try {
    await connectDatabase(env.MONGODB_URI);
    const user = await User.create({
      name: credentials.data.ADMIN_NAME,
      email: credentials.data.ADMIN_EMAIL,
      password: credentials.data.ADMIN_PASSWORD,
      role: 'admin',
    });
    logger.info({ userId: user._id.toString() }, 'Admin account seeded');
  } catch (error) {
    logger.error({ errorName: error?.name }, 'Admin account seed failed');
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
}
