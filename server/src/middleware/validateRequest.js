import { ApiError } from '../utils/ApiError.js';

export function validateRequest(schema) {
  return function validateBody(req, _res, next) {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      return next(new ApiError(400, 'Validation failed'));
    }

    req.body = result.data;
    return next();
  };
}
