# Backend Plan

- **Chain track:** contracts, deploy and seed scripts, ABIs, `src/chain/`, `src/hashing/`, login, signup, and every route that prepares a transaction or verifies a mined one.
- **DB track:** `src/db/` (including `src/db/repositories/`), migrations, DB seed, and DB-only routes (profiles, availability, job board, statistics).

## Chain track

- **Unsaved steps count as verified** (Not started): `integrityStatus` only looks at stored records, so a batch whose chain event carries a data hash but whose record was never saved (DEMO-23, oil pickup to the exporter) shows `verified`. A hashed event (`harvestDataHash`, `outgoingDataHash` or `intakeDataHash` not zero) with no stored record should make it `incomplete`, in `GET /batches/:id/verify` and `POST /batches/verify`.
- **Licence certificate on the profile, approval and registration** (Not started): the DB side is done. `participant_profiles.license_certificate` holds `{ name, sha256 }`; `profileSchema` accepts an optional `licenseCertificate`; `PATCH /me/profile` replaces it (stored PDF uploaded by the caller); `GET /me/profile` and `GET /admin/participants` show it. `requireStoredPdf(certificate, { uploadedBy })` in `src/services/licenseCertificate.js` checks the file. Three changes in Chain files remain: in `roleProfile.js` add `"licenseCertificate"` to `SHARED_FIELDS`, so registration stores it; in `signup.service.js` `approveApplication`, pass the application's certificate in the profile (`{ ...splitProfile(application.profile).profile, licenseCertificate }` when it is set), so approval copies it; in `admin.service.js` `confirmRoleChange`, call `requireStoredPdf(parsed.profile.licenseCertificate)` before saving when it is sent, so the admin can only set a stored PDF. Until then the field is accepted at registration but not saved.
- **Total for the two chain-side paged lists** (Not started): `GET /admin/participants/:address/events` and `GET /admin/role-changes` take `limit` and `offset` but return no `total`; every DB-side paged list now does (the number of matches before paging).

## DB track

- **New routes in the OpenAPI list** (Known limit): every new DB-only route needs an entry in `src/api/openapi/routes.js` and `npm run docs:openapi`, or `tests/unit/openapi.test.js` fails.
