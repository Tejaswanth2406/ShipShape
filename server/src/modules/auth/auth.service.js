import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import User from '../users/user.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { createAccessToken } from '../../utils/accessToken.js';
import { ActivityActions, ActivityEntityTypes } from '../activity/activity.constants.js';
import { recordActivityBestEffort } from '../activity/activity.service.js';

const dummyPasswordHash = bcrypt.hash(randomBytes(32).toString('hex'), 12);

function toSafeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

export async function registerUser({ name, email, password }) {
  let user;
  try {
    user = await User.create({ name, email, password });
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(409, 'Email address is already registered');
    }

    throw error;
  }

  const safeUser = toSafeUser(user);
  const accessToken = createAccessToken(safeUser.id);

  await recordActivityBestEffort({
    actorId: safeUser.id,
    action: ActivityActions.AUTH_REGISTERED,
    entityType: ActivityEntityTypes.USER,
    entityId: safeUser.id,
    entityName: `User ${safeUser.id}`,
    description: 'User registered',
    metadata: { role: safeUser.role },
  });

  return {
    user: safeUser,
    accessToken,
  };
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email }).select('+password');
  const passwordMatches = user
    ? await user.comparePassword(password)
    : await bcrypt.compare(password, await dummyPasswordHash);

  if (!user || !passwordMatches) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const safeUser = toSafeUser(user);
  const accessToken = createAccessToken(safeUser.id);

  await recordActivityBestEffort({
    actorId: safeUser.id,
    action: ActivityActions.AUTH_LOGGED_IN,
    entityType: ActivityEntityTypes.USER,
    entityId: safeUser.id,
    entityName: `User ${safeUser.id}`,
    description: 'User logged in',
  });
  return {
    user: safeUser,
    accessToken,
  };
}

export async function findSafeUserById(userId) {
  const user = await User.findById(userId);
  return user ? toSafeUser(user) : null;
}
