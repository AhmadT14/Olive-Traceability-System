// Error with an HTTP status, a stable code, optional details and cause.
export class AppError extends Error {
  constructor(status, message, { code, details, cause } = {}) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code ?? "INTERNAL_ERROR";
    this.details = details;
    if (cause !== undefined) this.cause = cause;
  }
}

// Creates a 400 error.
export const badRequest = (code, message, details) =>
  new AppError(400, message, { code, details });

// Creates a 422 error.
export const unprocessable = (code, message, details) =>
  new AppError(422, message, { code, details });

// Creates a 401 error.
export const unauthorized = (code, message) =>
  new AppError(401, message, { code });

// Creates a 403 error.
export const forbidden = (code, message) =>
  new AppError(403, message, { code });

// Creates a 404 error.
export const notFound = (code, message) => new AppError(404, message, { code });

// Creates a 409 error.
export const conflict = (code, message) => new AppError(409, message, { code });

// Creates a 500 error with its cause.
export const internalError = (message, cause) =>
  new AppError(500, message, { code: "INTERNAL_ERROR", cause });

// Creates a 503 error with its cause.
export const serviceUnavailable = (code, message, cause) =>
  new AppError(503, message, { code, cause });

// Tells whether a database error is a unique constraint violation.
export const isUniqueViolation = (err) =>
  err?.code === "23505" || err?.cause?.code === "23505";
