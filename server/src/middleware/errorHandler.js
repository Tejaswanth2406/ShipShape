import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../config/logger.js';

export function errorHandler(error, _req, res, _next) {
  let statusCode = error instanceof ApiError ? error.statusCode : 500;
  let message = error instanceof ApiError ? error.message : 'Internal server error';

  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    statusCode = 400;
    message = 'Invalid JSON request body';
  } else if (error instanceof ZodError) {
    statusCode = 400;
    message = 'Validation failed';
  } else if (error instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message = 'Database validation failed';
  } else if (error instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = 'Invalid identifier';
  } else if (error?.name === 'MongoNetworkError' || error?.name === 'MongoServerSelectionError') {
    statusCode = 503;
    message = 'Database unavailable';
  }

  if (statusCode >= 500) {
    logger.error({ errorName: error?.name, statusCode }, 'Request failed');
  }

  res.status(statusCode).json({
    success: false,
    message,
  });
}
