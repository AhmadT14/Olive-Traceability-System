import { Router } from "express";
import { CATEGORIES } from "../../validation/categories.js";
import { categoriesResponseSchema } from "../../validation/response.schemas.js";
import { handle } from "../response.js";

const router = Router();

router.get(
  "/categories",
  handle(
    async () => ({ status: 200, body: { categories: CATEGORIES } }),
    categoriesResponseSchema,
  ),
);

export default router;
