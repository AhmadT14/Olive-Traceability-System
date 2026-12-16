import { z } from "zod";

// Response contracts. Routes pass one of these to handle(), which validates
// the service output before it is serialised. Validation never mutates or
// replaces the payload - the original object is still what gets sent - so
// adding a schema cannot silently drop fields the frontend relies on.
//
// A mismatch is a backend bug, so it is reported as a 500 rather than leaking
// a partially shaped response to the client.

const timestamp = z.union([z.date(), z.string()]);
const nullableTimestamp = z.union([z.date(), z.string(), z.null()]);
const jsonObject = z.record(z.string(), z.unknown());
const roles = z.array(z.string());

const transactionSchema = z.object({
  to: z.string(),
  data: z.string(),
  value: z.string(),
  from: z.string(),
  chainId: z.number(),
  gas: z.string(),
});

const chainBatchSchema = z.object({
  batchId: z.string(),
  status: z.string(),
  stage: z.string(),
  custodian: z.string(),
  pendingTarget: z.string(),
  destination: z.string(),
  reservedBy: z.string(),
  reservedUntil: z.string().nullable(),
});

export const healthResponseSchema = z.object({
  ok: z.boolean(),
  checks: z.record(z.string(), z.object({ ok: z.boolean() }).passthrough()),
});

export const roleChangesResponseSchema = z.object({
  total: z.number().int().nonnegative(),
  changes: z.array(
    z.object({
      action: z.enum(["granted", "revoked"]),
      role: z.string(),
      address: z.string(),
      by: z.string(),
      txHash: z.string(),
      blockNumber: z.number(),
      at: z.string(),
    }),
  ),
});

export const participantRolesResponseSchema = z.object({
  address: z.string(),
  roles,
});

export const sessionSchema = participantRolesResponseSchema.extend({
  isAdmin: z.boolean(),
  isOwner: z.boolean(),
  expiresAt: z.string(),
});

export const nonceResponseSchema = z.object({
  address: z.string(),
  nonce: z.string(),
  message: z.string(),
});

export const loginResponseSchema = sessionSchema.extend({
  token: z.string(),
});

export const chainBatchResponseSchema = chainBatchSchema;

export const historyResponseSchema = z.object({
  batchId: z.string(),
  participants: z.record(
    z.string(),
    z.object({ name: z.string().nullable(), location: z.string().nullable() }),
  ),
  events: z.array(
    z.object({
      name: z.string(),
      txHash: z.string(),
      blockNumber: z.number(),
      args: z.record(z.string(), z.string()),
      details: z.union([
        z.null(),
        z.object({
          type: z.string(),
          payloadVersion: z.number(),
          recordedAt: timestamp,
          values: jsonObject,
        }),
      ]),
    }),
  ),
});

const integritySchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("verified"),
    onChainHash: z.string(),
    computedHash: z.string(),
  }),
  z.object({
    status: z.literal("hash_mismatch"),
    onChainHash: z.string(),
    computedHash: z.string(),
  }),
  z.object({ status: z.literal("event_not_found_on_chain") }),
  z.object({
    status: z.literal("unverifiable"),
    reason: z.string(),
  }),
  z.object({
    status: z.literal("metadata_mismatch"),
    expectedEvent: z.string(),
  }),
]);

const quantityReferenceSchema = z.object({
  detailsType: z.string(),
  field: z.string(),
  value: z.string(),
  txHash: z.string(),
});

const quantityWarningSchema = z.object({
  type: z.literal("quantity_mismatch"),
  leg: z.string(),
  check: z.enum([
    "picked_up_vs_listed",
    "delivered_vs_picked_up",
    "received_vs_delivered",
  ]),
  earlier: quantityReferenceSchema,
  later: quantityReferenceSchema,
});

export const verificationResponseSchema = z.object({
  batch: chainBatchSchema,
  integrityStatus: z.enum(["verified", "mismatch", "incomplete"]),
  events: z.array(
    z.object({
      txHash: z.string(),
      contractEvent: z.string(),
      detailsType: z.string(),
      payloadVersion: z.number(),
      recordedAt: timestamp,
      details: jsonObject,
      integrity: integritySchema,
      attachments: z.array(
        z.object({
          name: z.string(),
          sha256: z.string(),
          status: z.enum(["verified", "missing", "mismatch"]),
        }),
      ),
    }),
  ),
  missingRecords: z.array(
    z.object({
      txHash: z.string(),
      contractEvent: z.string(),
      blockNumber: z.number(),
    }),
  ),
  warnings: z.array(quantityWarningSchema),
});

export const transactionResponseSchema = z.object({
  hash: z.string(),
  success: z.boolean(),
  blockNumber: z.number(),
  events: z.array(
    z.object({
      name: z.string(),
      args: z.record(z.string(), z.string()),
    }),
  ),
});

export const writeAckSchema = z.object({
  batchId: z.string(),
  txHash: z.string(),
});

export const claimAckSchema = z.object({
  batchId: z.string(),
  txHash: z.string(),
  transporter: z.string(),
  productType: z.enum(["olive", "oil"]),
});

export const handoverAckSchema = z.object({
  batchId: z.string(),
  txHash: z.string(),
  targetAddress: z.string(),
  productType: z.enum(["olive", "oil"]),
});

export const receiptAckSchema = z.object({
  batchId: z.string(),
  txHash: z.string(),
  stage: z.string(),
});

const destinationSchema = z.object({
  address: z.string(),
  name: z.string().nullable(),
  role: z.string(),
});

export const destinationsResponseSchema = z.object({
  role: z.string(),
  destinations: z.array(destinationSchema),
});

export const batchDestinationsResponseSchema = z.object({
  batchId: z.string(),
  stage: z.string(),
  role: z.string(),
  destinations: z.array(destinationSchema),
});

const jobPartySchema = z.object({
  name: z.string().nullable(),
  role: z.string().nullable(),
  roles,
});

export const jobResponseSchema = z.object({
  id: z.number(),
  status: z.string(),
  batchId: z.string(),
  stage: z.string(),
  source: jobPartySchema,
  destination: jobPartySchema.extend({ address: z.string() }),
  outgoingDetails: z.union([z.null(), jsonObject]),
  reservedAt: nullableTimestamp,
  reservedUntil: nullableTimestamp,
  reservationBlocked: z.boolean(),
  createdAt: nullableTimestamp,
});

const applicationSchema = z.object({
  id: z.number(),
  address: z.string(),
  role: z.string(),
  status: z.enum(["pending", "approved", "rejected"]),
  profile: jsonObject,
  licenseCertificate: z
    .object({ name: z.string(), sha256: z.string() })
    .nullable(),
  certificateFiles: z.array(z.object({ name: z.string(), sha256: z.string() })),
  rejectionReason: z.string().nullable(),
  reviewedBy: z.string().nullable(),
  createdAt: timestamp,
  reviewedAt: nullableTimestamp,
});

export const myApplicationResponseSchema = z.object({
  application: applicationSchema.nullable(),
});

export const applicationsResponseSchema = z.object({
  total: z.number().int().nonnegative(),
  applications: z.array(applicationSchema),
});

export const pendingSavesResponseSchema = z.object({
  total: z.number().int().nonnegative(),
  saves: z.array(
    z.object({
      id: z.number(),
      batchId: z.string(),
      detailsType: z.string(),
      status: z.enum(["pending", "confirmed", "failed"]),
      txHash: z.string().nullable(),
      failureReason: z.string().nullable(),
      payload: jsonObject,
      createdAt: timestamp,
      resolvedAt: nullableTimestamp,
    }),
  ),
});

export const categoriesResponseSchema = z.object({
  categories: z.record(
    z.string(),
    z.object({
      otherField: z.string().nullable(),
      values: z.array(
        z.object({ code: z.string(), en: z.string(), ar: z.string() }),
      ),
    }),
  ),
});

export const attachmentResponseSchema = z.object({
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  contentType: z.string(),
  size: z.number().int().positive(),
  fileName: z.string().nullable(),
});

export const delayStatsResponseSchema = z.object({
  deliveries: z.number(),
  delayed: z.number(),
  totalMinutes: z.number(),
  averageMinutes: z.number(),
  maxMinutes: z.number(),
  byReason: z.array(
    z.object({
      reason: z.string(),
      count: z.number(),
      totalMinutes: z.number(),
    }),
  ),
  byTransporter: z.array(
    z.object({
      address: z.string().nullable(),
      name: z.string().nullable(),
      count: z.number(),
      totalMinutes: z.number(),
    }),
  ),
});

export const delaysResponseSchema = z.object({
  total: z.number().int().nonnegative(),
  delays: z.array(
    z.object({
      batchId: z.string(),
      txHash: z.string(),
      transporter: z.string().nullable(),
      delayMinutes: z.number(),
      delayReason: z.string().nullable(),
      delayLocation: z.string().nullable(),
      delayReasonOther: z.string().nullable(),
      delayLocationOther: z.string().nullable(),
      delayPlace: z.string().nullable(),
      delayLatitude: z.number().nullable(),
      delayLongitude: z.number().nullable(),
      recordedAt: timestamp,
    }),
  ),
});

export const batchSearchResponseSchema = z.object({
  total: z.number().int().nonnegative(),
  batches: z.array(
    z.object({
      batchId: z.string(),
      farmer: z.object({
        address: z.string().nullable(),
        name: z.string().nullable(),
      }),
      oliveType: z.string().nullable(),
      harvestDate: z.string().nullable(),
      quantity: z.union([z.string(), z.number()]).nullable(),
      stage: z.string(),
      status: z.string(),
      recordedAt: timestamp,
    }),
  ),
});

export const jobsResponseSchema = z.object({
  total: z.number().int().nonnegative(),
  jobs: z.array(jobResponseSchema),
});

export const preparedBatchResponseSchema = z.object({
  batchId: z.string(),
  destinationAddress: z.string(),
  destinationRole: z.string(),
  dataHash: z.string(),
  transaction: transactionSchema,
});

export const preparedClaimResponseSchema = z.object({
  batchId: z.string(),
  productType: z.enum(["olive", "oil"]),
  dataHash: z.string(),
  transaction: transactionSchema,
  quantityWarnings: z.array(quantityWarningSchema),
});

export const preparedHandoverResponseSchema = z.object({
  batchId: z.string(),
  targetAddress: z.string(),
  productType: z.enum(["olive", "oil"]),
  dataHash: z.string(),
  transaction: transactionSchema,
  quantityWarnings: z.array(quantityWarningSchema),
});

export const preparedReceiptResponseSchema = z.object({
  batchId: z.string(),
  dataHash: z.string(),
  transaction: transactionSchema,
  quantityWarnings: z.array(quantityWarningSchema),
});

export const preparedReservationResponseSchema = z.object({
  id: z.number(),
  batchId: z.string(),
  transaction: transactionSchema,
});

export const preparedReserveResponseSchema =
  preparedReservationResponseSchema.extend({ reservedUntil: z.string() });

export const roleChangePreparedResponseSchema = z.object({
  address: z.string(),
  role: z.string(),
  action: z.enum(["register", "revoke"]),
  transaction: transactionSchema,
});

export const adminsResponseSchema = z.object({
  admins: z.array(z.object({ address: z.string(), isOwner: z.boolean() })),
});

export const adminChangePreparedResponseSchema = z.object({
  address: z.string(),
  action: z.enum(["add", "remove"]),
  transaction: transactionSchema,
});

export const roleChangeConfirmedResponseSchema = z.object({
  address: z.string(),
  action: z.enum(["register", "revoke"]),
  role: z.string(),
  txHash: z.string(),
  roles,
  profileStored: z.boolean(),
});

export const publicProfileResponseSchema = z.object({
  address: z.string(),
  name: z.string().nullable(),
  location: z.string().nullable(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  roles,
});

const licenseCertificateSchema = z
  .object({ name: z.string(), sha256: z.string() })
  .nullable();

const certificateFilesSchema = z.array(
  z.object({ name: z.string(), sha256: z.string() }),
);

const profileFieldsSchema = z.object({
  name: z.string().nullable(),
  contactPhone: z.string().nullable(),
  email: z.string().nullable(),
  address: z.string().nullable(),
  location: z.string().nullable(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  availability: z.string().nullable(),
  details: jsonObject,
  licenseCertificate: licenseCertificateSchema,
  certificateFiles: certificateFilesSchema,
});

export const myProfileResponseSchema = z.object({
  address: z.string(),
  roles,
  profile: profileFieldsSchema,
});

export const availabilityResponseSchema = z.object({
  address: z.string(),
  availability: z.string(),
});

export const myBatchesResponseSchema = z.object({
  holding: z.array(chainBatchSchema),
  listedByMe: z.array(chainBatchSchema),
  awaitingMyConfirmation: z.array(chainBatchSchema),
});

export const adminParticipantsResponseSchema = z.object({
  total: z.number().int().nonnegative(),
  participants: z.array(
    z.object({
      address: z.string(),
      name: z.string().nullable(),
      location: z.string().nullable(),
      availability: z.string().nullable(),
      licenseCertificate: licenseCertificateSchema,
      certificateFiles: certificateFilesSchema,
      roles,
    }),
  ),
});

export const receivedBatchesResponseSchema = z.object({
  total: z.number().int().nonnegative(),
  batches: z.array(
    z.object({
      batchId: z.string(),
      txHash: z.string(),
      detailsType: z.string(),
      receivedAt: z.string(),
      quantityReceived: z.union([z.string(), z.number()]).nullable(),
    }),
  ),
});

export const batchStageStatsResponseSchema = z.object({
  stages: z.array(z.object({ stage: z.string(), count: z.number() })),
});

export const createdBatchesResponseSchema = z.object({
  total: z.number().int().nonnegative(),
  batches: z.array(
    chainBatchSchema.extend({
      harvestDate: z.string().nullable(),
      quantity: z.union([z.string(), z.number()]).nullable(),
      olive_type: z.string().nullable(),
      createdBlock: z.number(),
      createdAt: z.string(),
    }),
  ),
});

export const verifyBatchesResponseSchema = z.object({
  results: z.array(
    z.object({
      batchId: z.string(),
      integrityStatus: z.enum([
        "verified",
        "mismatch",
        "incomplete",
        "not_found",
      ]),
    }),
  ),
});

export const participantEventsResponseSchema = z.object({
  total: z.number().int().nonnegative(),
  events: z.array(
    z.object({
      batchId: z.string(),
      eventName: z.string(),
      txHash: z.string(),
      blockNumber: z.number(),
      at: z.string(),
      recordedAt: nullableTimestamp,
      integrity: z
        .enum([
          "verified",
          "hash_mismatch",
          "metadata_mismatch",
          "event_not_found_on_chain",
          "unverifiable",
        ])
        .nullable(),
    }),
  ),
});

export const createdStatsResponseSchema = z.object({
  total: z.number().int().nonnegative(),
  kilograms: z.number().nonnegative(),
  byMonth: z.array(
    z.object({
      month: z.string(),
      batches: z.number().int().nonnegative(),
      kilograms: z.number().nonnegative(),
    }),
  ),
  byStage: z.array(z.object({ stage: z.string(), count: z.number() })),
});

export const receivedStatsResponseSchema = z.object({
  total: z.number().int().nonnegative(),
  byMonth: z.array(
    z.object({
      month: z.string(),
      detailsType: z.string(),
      batches: z.number().int().nonnegative(),
      quantity: z.number().nonnegative(),
    }),
  ),
});

export const jobStatsResponseSchema = z.object({
  routes: z.array(
    z.object({
      from: z.string().nullable(),
      to: z.string().nullable(),
      open: z.number().int().nonnegative(),
      active: z.number().int().nonnegative(),
      completed: z.number().int().nonnegative(),
    }),
  ),
});

export const participantStatsResponseSchema = z.object({
  total: z.number().int().nonnegative(),
  withoutRole: z.number().int().nonnegative(),
  byRole: z.array(
    z.object({ role: z.string(), count: z.number().int().nonnegative() }),
  ),
});
