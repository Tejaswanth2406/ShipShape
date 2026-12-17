import { ApiError } from '../utils/ApiError.js';

export function validateRequest(schema, { source = 'body', target = source } = {}) {
  return function validateInput(req, _res, next) {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      return next(new ApiError(400, 'Validation failed'));
    }

    req[target] = result.data;
    return next();
  };
}
