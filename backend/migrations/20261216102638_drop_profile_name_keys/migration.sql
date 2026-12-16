UPDATE "participant_profiles"
SET "name" = left(COALESCE(
  NULLIF(btrim("details"->>'farmName'), ''),
  NULLIF(btrim("details"->>'companyName'), ''),
  NULLIF(btrim("details"->>'facilityName'), ''),
  NULLIF(btrim("details"->>'businessName'), '')
), 255)
WHERE COALESCE(btrim("name"), '') = ''
  AND COALESCE(
    NULLIF(btrim("details"->>'farmName'), ''),
    NULLIF(btrim("details"->>'companyName'), ''),
    NULLIF(btrim("details"->>'facilityName'), ''),
    NULLIF(btrim("details"->>'businessName'), '')
  ) IS NOT NULL;
--> statement-breakpoint
UPDATE "participant_profiles"
SET "details" = "details" - 'farmName' - 'companyName' - 'facilityName' - 'businessName'
WHERE "details" ?| array['farmName', 'companyName', 'facilityName', 'businessName'];
--> statement-breakpoint
UPDATE "registration_applications"
SET "profile" = jsonb_set("profile", '{name}', to_jsonb(left(COALESCE(
  NULLIF(btrim("profile"->'details'->>'farmName'), ''),
  NULLIF(btrim("profile"->'details'->>'companyName'), ''),
  NULLIF(btrim("profile"->'details'->>'facilityName'), ''),
  NULLIF(btrim("profile"->'details'->>'businessName'), '')
), 255)))
WHERE COALESCE(btrim("profile"->>'name'), '') = ''
  AND jsonb_typeof("profile"->'details') = 'object'
  AND COALESCE(
    NULLIF(btrim("profile"->'details'->>'farmName'), ''),
    NULLIF(btrim("profile"->'details'->>'companyName'), ''),
    NULLIF(btrim("profile"->'details'->>'facilityName'), ''),
    NULLIF(btrim("profile"->'details'->>'businessName'), '')
  ) IS NOT NULL;
--> statement-breakpoint
UPDATE "registration_applications"
SET "profile" = jsonb_set(
  "profile",
  '{details}',
  ("profile"->'details') - 'farmName' - 'companyName' - 'facilityName' - 'businessName'
)
WHERE jsonb_typeof("profile"->'details') = 'object'
  AND "profile"->'details' ?| array['farmName', 'companyName', 'facilityName', 'businessName'];
