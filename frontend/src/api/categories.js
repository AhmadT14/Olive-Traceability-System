import { request } from "./client";
import { USE_MOCKS } from "./config";
import { categoriesMock } from "../mocks/categories";

// API.md "Categories": the fixed lists of the category fields, no token.
// { categories: { <field>: { otherField, values: [{ code, en, ar }] } } }
export async function getCategories() {
  if (USE_MOCKS) return categoriesMock();
  return request("/categories");
}
