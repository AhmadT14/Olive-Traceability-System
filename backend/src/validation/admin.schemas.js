import { z } from "zod";
import { registrationProfileSchema } from "./participant.schemas.js";
import {
  attachmentSchema,
  txHashSchema,
  walletAddressSchema,
} from "./common.schemas.js";
import { RoleNames } from "../chain/enums.js";

export const roleNames = RoleNames;

export const prepareRoleChangeSchema = z.object({
  address: walletAddressSchema,
  role: z.enum(roleNames),
  action: z.enum(["register", "revoke"]),
  licenseCertificate: attachmentSchema.optional(),
});

export const prepareAdminChangeSchema = z.object({
  address: walletAddressSchema,
  action: z.enum(["add", "remove"]),
});

const roleChangeIdentity = {
  address: walletAddressSchema,
  role: z.enum(roleNames),
  txHash: txHashSchema,
};

export const confirmRoleChangeSchema = z.discriminatedUnion("action", [
  z.object({
    ...roleChangeIdentity,
    action: z.literal("register"),
    profile: registrationProfileSchema,
  }),
  z.object({
    ...roleChangeIdentity,
    action: z.literal("revoke"),
  }),
]);
