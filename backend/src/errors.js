// Error with an HTTP status, optional details and cause.
export class AppError extends Error {
  constructor(status, message, { details, cause } = {}) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.details = details;
    if (cause !== undefined) this.cause = cause;
  }
}

// Creates a 400 error.
export const badRequest = (message, details) =>
  new AppError(400, message, { details });

// Creates a 422 error.
export const unprocessable = (message, details) =>
  new AppError(422, message, { details });

// Creates a 401 error.
export const unauthorized = (message) => new AppError(401, message);

// Creates a 403 error.
export const forbidden = (message) => new AppError(403, message);

// Creates a 404 error.
export const notFound = (message) => new AppError(404, message);

// Creates a 409 error.
export const conflict = (message) => new AppError(409, message);

// Creates a 500 error with its cause.
export const internalError = (message, cause) =>
  new AppError(500, message, { cause });

// Creates a 503 error with its cause.
export const serviceUnavailable = (message, cause) =>
  new AppError(503, message, { cause });

// Tells whether a database error is a unique constraint violation.
export const isUniqueViolation = (err) =>
  err?.code === "23505" || err?.cause?.code === "23505";
