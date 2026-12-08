import { describe, expect, it } from "vitest";
import { recordQuantitySchema } from "../../src/validation/common.schemas.js";

describe("record quantities", () => {
  it.each([1200, "1200", "1200.5", 1200.5, "1200.50", 0.01, " 12.25 ", 0.29])(
    "accepts %s",
    (value) => {
      expect(recordQuantitySchema.safeParse(value).success).toBe(true);
    },
  );

  it.each(["1200.004", 1200.004, "0.001", 12.505, "", "0", -1, "abc"])(
    "refuses %s",
    (value) => {
      expect(recordQuantitySchema.safeParse(value).success).toBe(false);
    },
  );
});
