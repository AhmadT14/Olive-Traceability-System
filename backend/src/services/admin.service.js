import { getAddress } from "ethers";
import { registry } from "../chain/contracts.js";
import {
  decodeRegistryTx,
  getRoleChanges,
  hasAdminRole,
  hasRole,
  ROLES,
} from "../chain/reader.js";
import { config } from "../config.js";
import {
  AppError,
  conflict,
  forbidden,
  internalError,
  notFound,
} from "../errors.js";
import * as participantRepository from "../db/repositories/participant.repository.js";
import { runInTransaction } from "../db/repositories/unitOfWork.js";
import {
  confirmRoleChangeSchema,
  prepareRoleChangeSchema,
  roleNames,
} from "../validation/admin.schemas.js";
import {
  pageOf,
  parseBody,
  parsePageQuery,
  parseTextQuery,
  parseWalletAddress,
} from "../validation/parse.js";
import {
  requireStoredCertificateFiles,
  requireStoredPdf,
} from "./licenseCertificate.js";
import { readRoles } from "./participant.service.js";
import { buildRoleProfile } from "./roleProfile.js";
import { prepareTransaction } from "./transaction.js";
import { sameAddress } from "../chain/addresses.js";

// Lets an admin prepare an unsigned register or revoke transaction for a participant's role.
export async function prepareRoleChange(user, body) {
  const parsed = parseBody(prepareRoleChangeSchema, body);
  const address = getAddress(parsed.address);
  const { role, action } = parsed;

  try {
    if (!(await hasAdminRole(user.address))) {
      throw forbidden("NOT_ADMIN", "caller is not a registry admin");
    }

    const alreadyHasRole = await hasRole(role, address);
    if (action === "register" && alreadyHasRole) {
      throw conflict("ALREADY_HAS_ROLE", "participant already has this role");
    }
    if (action === "revoke" && !alreadyHasRole) {
      throw conflict(
        "DOES_NOT_HAVE_ROLE",
        "participant does not have this role",
      );
    }
    if (action === "register" && parsed.licenseCertificate) {
      await requireStoredPdf(parsed.licenseCertificate);
    }

    const functionName =
      action === "register" ? "registerParticipant" : "revokeParticipant";
    const data = registry.interface.encodeFunctionData(functionName, [
      address,
      ROLES[role],
    ]);

    return {
      address,
      role,
      action,
      transaction: await prepareTransaction(
        user,
        config.REGISTRY_ADDRESS,
        data,
      ),
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("registry read failed", err);
  }
}

// Verifies a mined role change by the admin and, on register, saves the participant's profile.
export async function confirmRoleChange(user, body) {
  const parsed = parseBody(confirmRoleChangeSchema, body);
  const address = getAddress(parsed.address);
  const { action, role, txHash } = parsed;

  try {
    if (!(await hasAdminRole(user.address))) {
      throw forbidden("NOT_ADMIN", "caller is not a registry admin");
    }

    const decoded = await decodeRegistryTx(txHash);
    if (!decoded?.success) {
      throw notFound("TX_NOT_FOUND", "transaction not found or failed");
    }

    const eventName = action === "register" ? "RoleGranted" : "RoleRevoked";
    const roleEvent = decoded.events.find(
      (event) =>
        event.name === eventName &&
        String(event.args.role).toLowerCase() === ROLES[role].toLowerCase() &&
        sameAddress(event.args.account, address) &&
        sameAddress(event.args.sender, user.address),
    );
    if (!roleEvent) {
      throw conflict(
        "TX_EVENT_NOT_FOUND",
        `transaction has no matching ${eventName} event from caller`,
      );
    }

    const roleActive = await hasRole(role, address);
    if (roleActive !== (action === "register")) {
      throw conflict(
        "ROLE_STATE_MISMATCH",
        "on-chain role state does not match the action",
      );
    }

    if (action === "register") {
      if (parsed.profile.licenseCertificate) {
        await requireStoredPdf(parsed.profile.licenseCertificate);
      }
      await requireStoredCertificateFiles(parsed.profile.certificateFiles);
      await runInTransaction(async (exec) => {
        const stored = await participantRepository.findProfile(
          address.toLowerCase(),
          exec,
        );
        const { values: profileValues, updates: profileUpdates } =
          buildRoleProfile(address, role, parsed.profile, stored?.details);

        await participantRepository.insertIgnore(address.toLowerCase(), exec);
        await participantRepository.upsertProfile(
          profileValues,
          profileUpdates,
          exec,
        );
      });
    }

    const activeRoles = await Promise.all(
      roleNames.map(async (name) =>
        (await hasRole(name, address)) ? name : null,
      ),
    );

    return {
      address,
      action,
      role,
      txHash,
      roles: activeRoles.filter(Boolean),
      profileStored: action === "register",
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("role change confirmation failed", err);
  }
}

// Lists the participant directory with on-chain roles, for admins.
export async function listParticipants(user, query) {
  const page = parsePageQuery(query);
  const text = parseTextQuery(query?.query);

  try {
    if (!(await hasAdminRole(user.address))) {
      throw forbidden("NOT_ADMIN", "caller is not a registry admin");
    }

    const matches = await participantRepository.listDirectory({ query: text });
    const rows = pageOf(matches, page);
    const roles = await Promise.all(rows.map((row) => readRoles(row.address)));

    return {
      total: matches.length,
      participants: rows.map((row, index) => ({
        address: row.address,
        name: row.name ?? null,
        location: row.location ?? null,
        availability: row.availability ?? null,
        licenseCertificate: row.licenseCertificate ?? null,
        certificateFiles: row.certificateFiles ?? [],
        roles: roles[index],
      })),
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("participant directory lookup failed", err);
  }
}

// Lists on-chain role grants and revocations, for admins.
export async function listRoleChanges(user, query) {
  const page = parsePageQuery(query);
  const address =
    query?.address === undefined ? null : parseWalletAddress(query.address);

  try {
    if (!(await hasAdminRole(user.address))) {
      throw forbidden("NOT_ADMIN", "caller is not a registry admin");
    }
    const changes = await getRoleChanges(address);
    return { total: changes.length, changes: pageOf(changes, page) };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("role change lookup failed", err);
  }
}
