import { httpRequestDuration, httpRequests } from "../metrics.js";

const routeOf = (req) =>
  req.route ? `${req.baseUrl}${req.route.path}` : "unmatched";

export function recordRequestMetrics(req, res, next) {
  const stopTimer = httpRequestDuration.startTimer();
  res.on("finish", () => {
    const labels = {
      method: req.method,
      route: routeOf(req),
      status: String(res.statusCode),
    };
    httpRequests.inc(labels);
    stopTimer(labels);
  });
  next();
}
