import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import multer from 'multer';
import { HttpError } from '../services/validation.js';
import { reportServerError } from '../services/diagnostics.js';
export const notFound: RequestHandler = (_request, response) => {
  response.status(404).json({ message: 'Endpoint not found.' });
};
export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof HttpError) {
    response.status(error.status).json({ message: error.message });
    return;
  }
  if (error instanceof ZodError) {
    response.status(400).json({
      message: 'Invalid input.',
      details: error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
    return;
  }
  if (error instanceof multer.MulterError) {
    response.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({
      message:
        error.code === 'LIMIT_FILE_SIZE'
          ? 'Images must be 5 MB or smaller.'
          : 'Please upload one image at a time.',
    });
    return;
  }
  if (error?.code === '23505') {
    response.status(409).json({ message: 'This email, SKU, or name already exists.' });
    return;
  }
  if (error?.code === '23503') {
    response.status(400).json({ message: 'The referenced item was not found.' });
    return;
  }
  if (error?.code === '23514') {
    response
      .status(409)
      .json({ message: 'This item cannot be changed or the quantity exceeds the limit.' });
    return;
  }
  if (error?.type === 'entity.too.large') {
    response.status(413).json({ message: 'The upload is too large.' });
    return;
  }
  if (error?.status === 404) {
    response.status(404).json({ message: 'The requested file or item was not found.' });
    return;
  }
  const badJson = error instanceof SyntaxError && 'status' in error && error.status === 400;
  if (!badJson) reportServerError('API request failed', error);
  response
    .status(badJson ? 400 : 500)
    .json({ message: badJson ? 'Invalid JSON body.' : 'An unexpected error occurred.' });
};
