import express from "express";
import helmet from "helmet";
import { config } from "./config.js";
import participantsRoutes from "./api/routes/participants.routes.js";
import chainRoutes from "./api/routes/chain.routes.js";
import txRoutes from "./api/routes/tx.routes.js";
import historyRoutes from "./api/routes/history.routes.js";
import authRoutes from "./api/routes/auth.routes.js";
import batchesRoutes from "./api/routes/batches.routes.js";
import millRoutes from "./api/routes/mill.routes.js";
import storageRoutes from "./api/routes/storage.routes.js";
import exporterRoutes from "./api/routes/exporter.routes.js";
import importerRoutes from "./api/routes/importer.routes.js";
import prepareRoutes from "./api/routes/prepare.routes.js";
import destinationsRoutes from "./api/routes/destinations.routes.js";
import transporterRoutes from "./api/routes/transporter.routes.js";
import receiptRoutes from "./api/routes/receipt.routes.js";
import jobsRoutes from "./api/routes/jobs.routes.js";
import verificationRoutes from "./api/routes/verification.routes.js";
import adminRoutes from "./api/routes/admin.routes.js";
import meRoutes from "./api/routes/me.routes.js";
import applicationsRoutes from "./api/routes/applications.routes.js";
import signupRoutes from "./api/routes/signup.routes.js";
import searchRoutes from "./api/routes/search.routes.js";
import attachmentsRoutes from "./api/routes/attachments.routes.js";
import categoriesRoutes from "./api/routes/categories.routes.js";
import healthRoutes from "./api/routes/health.routes.js";
import docsRoutes from "./api/routes/docs.routes.js";
import { errorHandler, notFoundHandler } from "./api/errorHandler.js";
import { allowOrigins } from "./api/cors.js";
import { recordRequestMetrics } from "./api/requestMetrics.js";
import { authRateLimit, requestId } from "./api/security.js";
import { apiRateLimit, LOOKUP_ROUTES, lookupCaptcha } from "./api/limits.js";
import { hasParticipantSession } from "./auth/middleware.js";

// Builds the Express app with its middleware, rate limits and routes.
export function createApp({ redis = null } = {}) {
  const app = express();
  if (config.TRUST_PROXY > 0) app.set("trust proxy", config.TRUST_PROXY);
  app.use(requestId);
  app.use(recordRequestMetrics);
  if (config.CORS_ORIGIN.length > 0) app.use(allowOrigins(config.CORS_ORIGIN));
  app.use(helmet());
  if (config.API_RATE_LIMIT > 0) {
    app.use(apiRateLimit({ limit: config.API_RATE_LIMIT, client: redis }));
  }
  app.use("/auth/nonce", authRateLimit({ name: "nonce", client: redis }));
  app.use("/auth/login", authRateLimit({ name: "login", client: redis }));
  app.use(express.json());
  if (redis && config.HCAPTCHA_SECRET) {
    const captcha = lookupCaptcha({
      client: redis,
      secret: config.HCAPTCHA_SECRET,
      freeLookups: config.CAPTCHA_FREE_LOOKUPS,
      skip: hasParticipantSession,
    });
    for (const [method, path] of LOOKUP_ROUTES) app[method](path, captcha);
  }

  app.use(healthRoutes);
  app.use(docsRoutes);
  app.use(chainRoutes);
  app.use(participantsRoutes);
  app.use(txRoutes);
  app.use(historyRoutes);
  app.use(authRoutes);
  app.use(batchesRoutes);
  app.use(millRoutes);
  app.use(storageRoutes);
  app.use(exporterRoutes);
  app.use(importerRoutes);
  app.use(prepareRoutes);
  app.use(destinationsRoutes);
  app.use(transporterRoutes);
  app.use(receiptRoutes);
  app.use(jobsRoutes);
  app.use(verificationRoutes);
  app.use(adminRoutes);
  app.use(meRoutes);
  app.use(applicationsRoutes);
  app.use(signupRoutes);
  app.use(searchRoutes);
  app.use(attachmentsRoutes);
  app.use(categoriesRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
