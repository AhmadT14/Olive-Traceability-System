import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import { buildSpec } from "../openapi/spec.js";

const spec = buildSpec();
const router = Router();

router.get("/openapi.json", (req, res) => res.json(spec));
router.use(
  "/docs",
  swaggerUi.serve,
  swaggerUi.setup(spec, { swaggerOptions: { validatorUrl: null } }),
);

export default router;
