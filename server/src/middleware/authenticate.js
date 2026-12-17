import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyAccessToken } from '../utils/accessToken.js';
import { findSafeUserById } from '../modules/auth/auth.service.js';

function unauthorized() {
  return new ApiError(401, 'Invalid or expired access token');
}

export const authenticate = asyncHandler(async (req, _res, next) => {
  const authorization = req.get('authorization');
  const match = authorization?.match(/^Bearer\s+(\S+)$/i);

  if (!match) {
    throw new ApiError(401, 'Authentication required');
  }

  let payload;
  try {
    payload = verifyAccessToken(match[1]);
  } catch (error) {
    if (error?.name === 'TokenExpiredError'
      || error?.name === 'JsonWebTokenError'
      || error?.name === 'NotBeforeError') {
      throw unauthorized();
    }

    throw error;
  }

  if (!payload
    || typeof payload !== 'object'
    || typeof payload.sub !== 'string'
    || !/^[a-f\d]{24}$/i.test(payload.sub)) {
    throw unauthorized();
  }

  const user = await findSafeUserById(payload.sub);
  if (!user) {
    throw unauthorized();
  }

  req.user = user;
  return next();
});
