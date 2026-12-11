/** Error that carries an HTTP status code and optional field details. */
export class AppError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.details = details;
  }
}

/** Wraps an async route handler so rejected promises reach the error middleware. */
export function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

export function notFound(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
  if (error.name === 'MulterError') {
    const message = error.code === 'LIMIT_FILE_SIZE'
      ? 'That image is too large. Please use a file under 6 MB.'
      : `Upload failed: ${error.message}`;
    res.status(400).json({ error: message });
    return;
  }

  if (error.name === 'ValidationError') {
    const details = Object.fromEntries(
      Object.entries(error.errors || {}).map(([field, err]) => [field, err.message]),
    );
    res.status(422).json({ error: 'Please check the product details.', details });
    return;
  }

  if (error.name === 'CastError') {
    res.status(400).json({ error: 'Invalid request value.' });
    return;
  }

  if (error.status) {
    res.status(error.status).json({ error: error.message, details: error.details });
    return;
  }

  if (typeof error.message === 'string' && error.message.startsWith('CORS blocked')) {
    res.status(403).json({ error: 'Request blocked by CORS policy.' });
    return;
  }

  console.error('[error]', error);
  res.status(500).json({ error: 'Something went wrong on the server.' });
}
