import { Router } from "express";
import { searchBatches } from "../../services/search.service.js";
import { batchSearchResponseSchema } from "../../validation/response.schemas.js";
import { handle } from "../response.js";

const router = Router();

router.get(
  "/batches",
  handle(
    async (req) => ({ status: 200, body: await searchBatches(req.query) }),
    batchSearchResponseSchema,
  ),
);

export default router;
