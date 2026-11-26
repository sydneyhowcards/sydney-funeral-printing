import { ErrorRequestHandler } from 'express';
import { StatusCodes } from 'http-status-codes';
import config from '../../config';
import ApiError from '../../errors/ApiError';
import handleValidationError from '../../errors/handleValidationError';
import handleZodError from '../../errors/handleZodError';
import { IErrorMessage } from '../../types/errors.types';
import { debugError } from '../../shared/debug';

const globalErrorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  let statusCode = 500;
  let message = 'Something went wrong';
  let errorMessages: IErrorMessage[] = [];

  if (error.name === 'ZodError') {
    const simplifiedError = handleZodError(error);
    statusCode = simplifiedError.statusCode;
    message = simplifiedError.message;
    errorMessages = simplifiedError.errorMessages;
  } else if (error.name === 'ValidationError') {
    const simplifiedError = handleValidationError(error);
    statusCode = simplifiedError.statusCode;
    message = simplifiedError.message;
    errorMessages = simplifiedError.errorMessages;
  } else if (error.name === 'CastError') {
    statusCode = StatusCodes.BAD_REQUEST;
    message = 'Invalid identifier';
    errorMessages = [
      {
        path: error.path || '',
        message: 'Invalid identifier format',
      },
    ];
  } else if (
    error.name === 'TokenExpiredError' ||
    error.name === 'JsonWebTokenError' ||
    error.name === 'NotBeforeError'
  ) {
    statusCode = StatusCodes.UNAUTHORIZED;
    message =
      error.name === 'TokenExpiredError' ? 'Session Expired' : 'Invalid token';
    errorMessages = [
      {
        path: '',
        message:
          error.name === 'TokenExpiredError'
            ? 'Your session has expired. Please log in again to continue.'
            : 'Authentication token is invalid.',
      },
    ];
  } else if ((error as { code?: number })?.code === 11000) {
    statusCode = StatusCodes.CONFLICT;
    message = 'Duplicate value already exists';
    errorMessages = [{ path: '', message: 'Duplicate value already exists' }];
  } else if (error.name === 'MulterError') {
    statusCode =
      error.code === 'LIMIT_FILE_SIZE'
        ? StatusCodes.REQUEST_TOO_LONG
        : StatusCodes.BAD_REQUEST;
    message = error.message || 'File upload failed';
    errorMessages = [{ path: '', message }];
  } else if (
    error instanceof SyntaxError &&
    (error as { type?: string }).type === 'entity.parse.failed'
  ) {
    statusCode = StatusCodes.BAD_REQUEST;
    message = 'Malformed JSON request body';
    errorMessages = [{ path: '', message }];
  } else if ((error as { type?: string }).type === 'entity.too.large') {
    statusCode = StatusCodes.REQUEST_TOO_LONG;
    message = 'Request payload is too large';
    errorMessages = [{ path: '', message }];
  } else if (error instanceof ApiError) {
    statusCode = error.statusCode;
    message = error.message;
    errorMessages = error.message
      ? [
          {
            path: '',
            message: error.message,
          },
        ]
      : [];
  } else if (error instanceof Error) {
    message = config.is_production ? 'Something went wrong' : error.message;
    errorMessages = message
      ? [
          {
            path: '',
            message,
          },
        ]
      : [];
  }

  if (statusCode >= 500) {
    console.error('[server-error]', {
      statusCode,
      path: req.originalUrl,
      message: error?.message,
    });
  } else {
    debugError('error', {
      statusCode,
      message,
      path: req.originalUrl,
    });
  }

  res.status(statusCode).json({
    success: false,
    message,
    errorMessages,
    stack: config.node_env !== 'production' ? error?.stack : undefined,
  });
};

export default globalErrorHandler;
