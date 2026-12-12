import { z } from "zod";

const GOVERNORATES = [
  "jenin",
  "tubas",
  "tulkarm",
  "nablus",
  "qalqilya",
  "salfit",
  "ramallah_al_bireh",
  "jericho",
  "jerusalem",
  "bethlehem",
  "hebron",
  "north_gaza",
  "gaza",
  "deir_al_balah",
  "khan_yunis",
  "rafah",
];

const OLIVE_VARIETIES = [
  "nabali",
  "nabali_muhassan",
  "souri",
  "rasie",
  "k18",
  "other",
];

const CULTIVATION_METHODS = ["organic", "conventional", "transitional"];

const IRRIGATION_METHODS = ["rain_fed", "drip", "sprinkler", "other"];

const HARVESTING_METHODS = ["hand_picked", "mechanical", "mixed"];

const EXTRACTION_METHODS = [
  "traditional_press",
  "two_phase",
  "three_phase",
];

const OIL_GRADES = [
  "extra_virgin",
  "virgin",
  "ordinary_virgin",
  "lampante",
];

const OLIVE_GRADES = ["grade_a", "grade_b", "grade_c"];

const CONDITION_LEVELS = ["good", "fair", "damaged"];

const PACKAGING_CONDITIONS = ["sealed", "opened", "damaged"];

export const DELAY_REASONS = ["checkpoint", "road_closure", "other"];

const RETAIL_BUSINESS_TYPES = [
  "supermarket",
  "grocery",
  "specialty_store",
  "online",
  "other",
];

export const CATEGORY_LISTS = {
  location: GOVERNORATES,
  olive_type: OLIVE_VARIETIES,
  cultivation_method: CULTIVATION_METHODS,
  irrigation_method: IRRIGATION_METHODS,
  harvesting_method: HARVESTING_METHODS,
  extraction_method: EXTRACTION_METHODS,
  oil_quality: OIL_GRADES,
  olive_quality: OLIVE_GRADES,
  product_condition: CONDITION_LEVELS,
  arrival_condition: CONDITION_LEVELS,
  pickup_condition: CONDITION_LEVELS,
  olive_condition: CONDITION_LEVELS,
  oil_condition: CONDITION_LEVELS,
  packaging_condition: PACKAGING_CONDITIONS,
  delay_reason: DELAY_REASONS,
  businessType: RETAIL_BUSINESS_TYPES,
};

export const governorateSchema = z.enum(GOVERNORATES);
export const oliveVarietySchema = z.enum(OLIVE_VARIETIES);
export const cultivationMethodSchema = z.enum(CULTIVATION_METHODS);
export const irrigationMethodSchema = z.enum(IRRIGATION_METHODS);
export const harvestingMethodSchema = z.enum(HARVESTING_METHODS);
export const extractionMethodSchema = z.enum(EXTRACTION_METHODS);
export const oilGradeSchema = z.enum(OIL_GRADES);
export const oliveGradeSchema = z.enum(OLIVE_GRADES);
export const conditionSchema = z.enum(CONDITION_LEVELS);
export const packagingConditionSchema = z.enum(PACKAGING_CONDITIONS);
export const retailBusinessTypeSchema = z.enum(RETAIL_BUSINESS_TYPES);

const regionNames = new Intl.DisplayNames(["en"], {
  type: "region",
  fallback: "none",
});

const NOT_COUNTRIES = new Set(["ZZ", "EU", "EZ", "UN", "QO", "XA", "XB"]);

const isCountryCode = (code) => {
  if (NOT_COUNTRIES.has(code)) return false;
  try {
    return regionNames.of(code) !== undefined;
  } catch {
    return false;
  }
};

const countryCodeSchema = z
  .string()
  .regex(/^[A-Z]{2}$/, "must be a two-letter ISO country code")
  .refine(isCountryCode, "must be a known country code");

export const destinationMarketsSchema = z
  .array(countryCodeSchema)
  .min(1)
  .max(50)
  .refine(
    (codes) => new Set(codes).size === codes.length,
    "destinationMarkets must not repeat a country",
  );
