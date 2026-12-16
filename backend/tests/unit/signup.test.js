import { test, beforeEach } from "vitest";
import assert from "node:assert/strict";
import { profileFor } from "../support/profiles.js";
import { stubModule, stubReader } from "../support/stubModule.js";

const reader = stubReader();
const applications = stubModule(
  "db/repositories/registrationApplication.repository.js",
  ["insert", "findById", "resolve"],
);
const files = stubModule("db/repositories/attachment.repository.js", [
  "findBySha256",
]);
const admin = stubModule("services/admin.service.js", [
  "prepareRoleChange",
  "confirmRoleChange",
]);

const {
  approveApplication,
  prepareApproval,
  rejectApplication,
  submitApplication,
} = await import("../../src/services/signup.service.js");

const APPLICANT = "0xAAAA000000000000000000000000000000000001";
const ADMIN = "0xBBBB000000000000000000000000000000000002";
const TX = `0x${"1".repeat(64)}`;
const CREATED = new Date(Date.UTC(2026, 10, 9));
const profile = profileFor("FARMER");
const certificate = { name: "licence.pdf", sha256: "a".repeat(64) };
const isoFile = { name: "iso.pdf", sha256: "b".repeat(64) };
const OPTIONAL_DETAIL_KEYS = [
  "certificationDetails",
  "licenseDetails",
  "exportLicenseDetails",
  "importLicenseDetails",
  "retailLicenseDetails",
];

const row = (overrides = {}) => ({
  id: 4,
  walletAddress: APPLICANT.toLowerCase(),
  role: "FARMER",
  status: "pending",
  profile,
  rejectionReason: null,
  reviewedBy: null,
  createdAt: CREATED,
  reviewedAt: null,
  ...overrides,
});

let calls;
let stored;
beforeEach(() => {
  calls = [];
  stored = row();
  reader.hasAdminRole = async (address) => address === ADMIN;
  reader.hasRole = async () => false;
  files.findBySha256 = async () => [
    {
      sha256: certificate.sha256,
      contentType: "application/pdf",
      uploadedBy: APPLICANT.toLowerCase(),
    },
  ];
  applications.insert = async (values) => {
    calls.push(["insert", values]);
    return [row(values)];
  };
  applications.findById = async () => (stored ? [stored] : []);
  applications.resolve = async (id, review) => {
    calls.push(["resolve", id, review]);
    return [row({ ...review, reviewedAt: CREATED })];
  };
  admin.prepareRoleChange = async (user, body) => {
    calls.push(["prepareRoleChange", user.address, body]);
    return { ...body, transaction: {} };
  };
  admin.confirmRoleChange = async (user, body) => {
    calls.push(["confirmRoleChange", user.address, body]);
    return {};
  };
});

test("a wallet submits an application for a role", async () => {
  const { application } = await submitApplication(
    { address: APPLICANT },
    { role: "FARMER", profile, licenseCertificate: certificate },
  );

  assert.deepEqual(calls, [
    [
      "insert",
      {
        walletAddress: APPLICANT.toLowerCase(),
        role: "FARMER",
        profile: {
          ...profile,
          licenseCertificate: certificate,
          certificateFiles: [],
        },
      },
    ],
  ]);
  assert.equal(application.status, "pending");
  assert.equal(application.address, APPLICANT.toLowerCase());
  assert.deepEqual(application.profile, profile);
  assert.deepEqual(application.licenseCertificate, certificate);
  assert.deepEqual(application.certificateFiles, []);
});

test("an application keeps its certificate files beside the licence", async () => {
  const { application } = await submitApplication(
    { address: APPLICANT },
    {
      role: "FARMER",
      profile,
      licenseCertificate: certificate,
      certificateFiles: [isoFile],
    },
  );
  assert.deepEqual(calls[0][1].profile.certificateFiles, [isoFile]);
  assert.deepEqual(application.profile, profile);
  assert.deepEqual(application.certificateFiles, [isoFile]);
});

test("certificate files must be at most ten distinct stored PDFs of the applicant", async () => {
  const body = (certificateFiles) => ({
    role: "FARMER",
    profile,
    licenseCertificate: certificate,
    certificateFiles,
  });
  const many = Array.from({ length: 11 }, (_, index) => ({
    name: `c${index}.pdf`,
    sha256: index.toString(16).padStart(64, "0"),
  }));
  await assert.rejects(submitApplication({ address: APPLICANT }, body(many)), {
    status: 422,
  });
  await assert.rejects(
    submitApplication({ address: APPLICANT }, body([isoFile, isoFile])),
    { status: 422 },
  );
  await assert.rejects(
    submitApplication(
      { address: APPLICANT },
      body([{ sha256: isoFile.sha256 }]),
    ),
    { status: 422 },
  );
  files.findBySha256 = async (hash) => [
    {
      contentType:
        hash === certificate.sha256 ? "application/pdf" : "image/png",
      uploadedBy: APPLICANT.toLowerCase(),
    },
  ];
  await assert.rejects(
    submitApplication({ address: APPLICANT }, body([isoFile])),
    { status: 400, code: "CERTIFICATE_FILE_NOT_PDF" },
  );
  assert.deepEqual(calls, []);
});

test("an application needs a licence certificate", async () => {
  await assert.rejects(
    submitApplication({ address: APPLICANT }, { role: "FARMER", profile }),
    { status: 422 },
  );
});

test("the licence certificate must be a stored PDF uploaded by the applicant", async () => {
  const body = { role: "FARMER", profile, licenseCertificate: certificate };
  files.findBySha256 = async () => [];
  await assert.rejects(submitApplication({ address: APPLICANT }, body), {
    status: 409,
    message: "licence certificate file is not stored",
  });
  files.findBySha256 = async () => [
    { contentType: "image/png", uploadedBy: APPLICANT.toLowerCase() },
  ];
  await assert.rejects(submitApplication({ address: APPLICANT }, body), {
    status: 400,
    message: "licence certificate must be a PDF",
  });
  files.findBySha256 = async () => [
    { contentType: "application/pdf", uploadedBy: ADMIN.toLowerCase() },
  ];
  await assert.rejects(submitApplication({ address: APPLICANT }, body), {
    status: 403,
    message: "licence certificate was uploaded by another wallet",
  });
  assert.deepEqual(calls, []);
});

test("a wallet cannot apply for a role it already holds", async () => {
  reader.hasRole = async () => true;
  await assert.rejects(
    submitApplication(
      { address: APPLICANT },
      { role: "FARMER", profile, licenseCertificate: certificate },
    ),
    { status: 409, message: "wallet already has this role" },
  );
  assert.deepEqual(calls, []);
});

test("a second pending application from one wallet is a conflict", async () => {
  applications.insert = async () => {
    throw Object.assign(new Error("duplicate"), { code: "23505" });
  };
  await assert.rejects(
    submitApplication(
      { address: APPLICANT },
      {
        role: "MILL",
        profile: profileFor("MILL"),
        licenseCertificate: certificate,
      },
    ),
    {
      status: 409,
      message: "an application is already pending for this wallet",
    },
  );
});

test("an application needs a role and a profile name", async () => {
  await assert.rejects(
    submitApplication({ address: APPLICANT }, { role: "ADMIN", profile: {} }),
    { status: 422 },
  );
});

test("only the admin can prepare an approval", async () => {
  await assert.rejects(prepareApproval({ address: APPLICANT }, "4"), {
    status: 403,
  });
  assert.deepEqual(calls, []);
});

test("the admin prepares the role grant for the applicant", async () => {
  await prepareApproval({ address: ADMIN }, "4");
  assert.deepEqual(calls, [
    [
      "prepareRoleChange",
      ADMIN,
      { address: APPLICANT.toLowerCase(), role: "FARMER", action: "register" },
    ],
  ]);
});

test("the approval is prepared with the application's licence certificate", async () => {
  stored = row({ profile: { ...profile, licenseCertificate: certificate } });
  await prepareApproval({ address: ADMIN }, "4");
  assert.deepEqual(calls, [
    [
      "prepareRoleChange",
      ADMIN,
      {
        address: APPLICANT.toLowerCase(),
        role: "FARMER",
        action: "register",
        licenseCertificate: certificate,
      },
    ],
  ]);
});

test("approving without a certificate sends the profile alone", async () => {
  await approveApplication({ address: ADMIN }, "4", { txHash: TX });
  assert.deepEqual(calls[0][2].profile, profile);
});

test("approving confirms the grant with the stored profile and closes the application", async () => {
  stored = row({
    profile: {
      ...profile,
      licenseCertificate: certificate,
      certificateFiles: [isoFile],
    },
  });
  const { application } = await approveApplication({ address: ADMIN }, "4", {
    txHash: TX,
  });

  assert.deepEqual(calls, [
    [
      "confirmRoleChange",
      ADMIN,
      {
        address: APPLICANT.toLowerCase(),
        role: "FARMER",
        action: "register",
        txHash: TX,
        profile: {
          ...profile,
          licenseCertificate: certificate,
          certificateFiles: [isoFile],
        },
      },
    ],
    ["resolve", 4, { status: "approved", reviewedBy: ADMIN.toLowerCase() }],
  ]);
  assert.equal(application.status, "approved");
});

test("an application that is not pending cannot be approved", async () => {
  stored = row({ status: "rejected" });
  await assert.rejects(
    approveApplication({ address: ADMIN }, "4", { txHash: TX }),
    { status: 409, message: "application is already rejected" },
  );
  assert.deepEqual(calls, []);
});

test("a missing application is not found", async () => {
  stored = null;
  await assert.rejects(
    rejectApplication({ address: ADMIN }, "9", { reason: "no papers" }),
    { status: 404, message: "application not found" },
  );
});

test("the admin rejects an application with a reason", async () => {
  const { application } = await rejectApplication({ address: ADMIN }, "4", {
    reason: "no farm papers",
  });

  assert.deepEqual(calls, [
    [
      "resolve",
      4,
      {
        status: "rejected",
        reviewedBy: ADMIN.toLowerCase(),
        rejectionReason: "no farm papers",
      },
    ],
  ]);
  assert.equal(application.rejectionReason, "no farm papers");
});

test("an invalid application id is a bad request", async () => {
  await assert.rejects(
    rejectApplication({ address: ADMIN }, "abc", { reason: "x" }),
    { status: 400, message: "invalid application id" },
  );
});

test("every profile field and role detail but the certificate and licence details is required and must not be blank", async () => {
  const { profileSchema, profileDetailsSchemas } =
    await import("../../src/validation/participant.schemas.js");
  for (const [role, schema] of Object.entries(profileDetailsSchemas)) {
    const full = profileFor(role);
    assert.ok(profileSchema.safeParse(full).success, role);
    assert.ok(schema.safeParse(full.details).success, role);
    for (const field of [
      "name",
      "contactPhone",
      "email",
      "address",
      "location",
      "details",
    ]) {
      for (const value of [undefined, "", "   "]) {
        assert.equal(
          profileSchema.safeParse({ ...full, [field]: value }).success,
          false,
          `${role} profile accepted ${field}=${JSON.stringify(value)}`,
        );
      }
    }
    for (const key of Object.keys(full.details)) {
      const blank = typeof full.details[key] === "number" ? 0 : "  ";
      const values = OPTIONAL_DETAIL_KEYS.includes(key)
        ? ["", blank]
        : [undefined, "", blank];
      for (const value of values) {
        assert.equal(
          schema.safeParse({ ...full.details, [key]: value }).success,
          false,
          `${role} details accepted ${key}=${JSON.stringify(value)}`,
        );
      }
    }
  }
});
