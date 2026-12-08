import { AppError } from "../errors.js";

// Sends an AppError as its status and message, or any other error as a logged 500.
export function sendError(res, err) {
  if (res.headersSent) return;

  const label = `request ${res.req?.id ?? "-"}:`;

  if (err instanceof AppError) {
    if (err.status >= 500) console.error(label, err.cause ?? err);
    const body = { error: err.message, code: err.code };
    if (err.details !== undefined) body.details = err.details;
    return res.status(err.status).json(body);
  }

  console.error(label, err);
  return res
    .status(500)
    .json({ error: "internal server error", code: "INTERNAL_ERROR" });
}

// Answers unknown routes with 404.
export function notFoundHandler(req, res) {
  res.status(404).json({ error: "not found", code: "NOT_FOUND" });
}

// Express error handler that maps body parsing errors to 400, 413 or 415, then sends the error.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err?.type === "entity.parse.failed") {
    return res
      .status(400)
      .json({ error: "invalid JSON body", code: "INVALID_JSON" });
  }
  if (err?.type === "entity.too.large") {
    return res
      .status(413)
      .json({ error: "request body too large", code: "BODY_TOO_LARGE" });
  }
  if (err?.type === "encoding.unsupported") {
    return res.status(415).json({
      error: "unsupported content encoding",
      code: "UNSUPPORTED_ENCODING",
    });
  }

  return sendError(res, err);
}
