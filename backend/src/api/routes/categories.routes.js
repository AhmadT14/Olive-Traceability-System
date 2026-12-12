import { Router } from "express";
import { CATEGORY_LISTS } from "../../validation/categories.js";
import { categoriesResponseSchema } from "../../validation/response.schemas.js";
import { handle } from "../response.js";

const router = Router();

router.get(
  "/categories",
  handle(
    async () => ({ status: 200, body: { categories: CATEGORY_LISTS } }),
    categoriesResponseSchema,
  ),
);

export default router;
